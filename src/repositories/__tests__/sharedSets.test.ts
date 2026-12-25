import type { Database } from '@nozbe/watermelondb';
import { makeTestDatabase } from '@/db/testDatabase';
import { ensureSeeded } from '@/db/seed';
import { Tables } from '@/db/schema';
import type MeasurementValue from '@/db/models/MeasurementValue';
import { readSharedSet, sharedSetMessage, sharedSetUrl, type SharedSet } from '@/lib/sharedSet';
import { createClient, DuplicateClientNameError, findClientByName, softDeleteClient, updateClient } from '../clients';
import { earlierValuesByItem, saveMeasurements } from '../items';
import { createSetWithMeasurements, setItems, setsForClient, softDeleteSet, updateSet } from '../sets';
import { clientOptions, findSameSet, importSharedSet, toSharedSet } from '../sharedSets';
import { getDefaultTemplateId } from '../templates';

const TAKEN = new Date(2026, 0, 24, 15, 30).getTime();
const SHARED: SharedSet = {
  clientName: 'Tunde Bello',
  label: 'Wedding agbada',
  templateName: "Men's",
  takenAt: TAKEN,
  note: 'room at the tummy',
  items: [
    { key: 'Neck', value: 16.5 },
    { key: 'Chest', value: 42 },
    { key: 'Sleeve length', value: 26.75 },
  ],
};

const count = (db: Database, table: string) => db.get(table).query().fetchCount();
const read = (text: string) => {
  const result = readSharedSet(text);
  if (!result.ok) throw new Error(result.reason);
  return result.set;
};

let db: Database;
beforeEach(async () => {
  db = makeTestDatabase();
  await ensureSeeded(db);
});

describe('importSharedSet', () => {
  it('saves the set to a new client, dated when it was measured', async () => {
    const set = await importSharedSet(db, SHARED, { clientName: 'Tunde Bello' });

    expect((await set.client.fetch()).name).toBe('Tunde Bello');
    expect(set.label).toBe('Wedding agbada');
    expect(set.note).toBe('room at the tummy');
    expect(set.templateNameSnapshot).toBe("Men's");
    // The server takes null for "no template", not an empty string.
    expect(set._raw).toMatchObject({ template_id: null });

    const items = await setItems(db, set.id);
    expect(items.map((i) => [i.key, i.position, i.unit, i.currentValue, i.currentValueAt])).toEqual([
      ['Neck', 0, 'in', 16.5, TAKEN],
      ['Chest', 1, 'in', 42, TAKEN],
      ['Sleeve length', 2, 'in', 26.75, TAKEN],
    ]);
    const values = await db.get<MeasurementValue>(Tables.measurementValues).query().fetch();
    expect(values.map((v) => [v.value, v.recordedAt, v.source])).toEqual([
      [16.5, TAKEN, 'manual'],
      [42, TAKEN, 'manual'],
      [26.75, TAKEN, 'manual'],
    ]);
  });

  it("adds a new set to a client already here and leaves their other sets alone", async () => {
    const client = await createClient(db, { name: 'Tunde Bello', phone: '0803' });
    const old = await importSharedSet(db, { ...SHARED, label: 'Old' }, { clientId: client.id });
    await importSharedSet(db, SHARED, { clientId: client.id });

    expect(await count(db, Tables.clients)).toBe(1);
    expect((await setsForClient(db, client.id)).map((s) => s.set.label).sort()).toEqual(['Old', 'Wedding agbada']);
    expect(await toSharedSet(db, old.id)).toEqual({ ...SHARED, label: 'Old' });
  });

  it("writes nothing when a new client's name is taken", async () => {
    await createClient(db, { name: 'tunde bello' });
    await expect(importSharedSet(db, SHARED, { clientName: 'Tunde Bello ' })).rejects.toBeInstanceOf(
      DuplicateClientNameError,
    );
    expect(await count(db, Tables.clients)).toBe(1);
    expect(await count(db, Tables.measurementSets)).toBe(0);
  });

  it('can be re-measured like any other set, keeping what was sent as history', async () => {
    const set = await importSharedSet(db, SHARED, { clientName: 'Tunde Bello' });
    const [neck, chest] = await setItems(db, set.id);
    await saveMeasurements(db, set.id, [
      { itemId: neck.id, value: 17 },
      { itemId: chest.id, value: 42 },
    ]);
    const earlier = await earlierValuesByItem(db, [neck.id, chest.id]);
    expect(earlier[neck.id].map((v) => [v.value, v.recordedAt])).toEqual([[16.5, TAKEN]]);
    expect(earlier[chest.id] ?? []).toEqual([]);
  });
});

describe('toSharedSet', () => {
  it('sends only what was measured, dated by its newest value', async () => {
    const set = await createSetWithMeasurements(db, {
      templateId: await getDefaultTemplateId(db),
      clientName: 'Amaka',
      items: [
        { key: 'Bust', position: 0, value: 36 },
        { key: 'Hip', position: 1, value: null },
        { key: 'Waist', position: 2, value: 28.25 },
      ],
    });
    const items = await setItems(db, set.id);
    const newest = items[0].currentValueAt! + 60_000;
    await db.write(() => items[2].update((it) => void (it.currentValueAt = newest)));

    expect(await toSharedSet(db, set.id)).toEqual({
      clientName: 'Amaka',
      label: undefined,
      templateName: set.templateNameSnapshot,
      takenAt: newest,
      note: undefined,
      items: [
        { key: 'Bust', value: 36 },
        { key: 'Waist', value: 28.25 },
      ],
    });
  });

  it('has nothing to send when nothing was measured', async () => {
    const set = await createSetWithMeasurements(db, {
      templateId: await getDefaultTemplateId(db),
      clientName: 'Amaka',
      items: [{ key: 'Bust', position: 0, value: null }],
    });
    expect(await toSharedSet(db, set.id)).toBeNull();
  });

  it("arrives on another tailor's phone as it left, by link or by message", async () => {
    const set = await importSharedSet(db, SHARED, { clientName: SHARED.clientName });
    const sent = (await toSharedSet(db, set.id))!;

    const other = makeTestDatabase();
    const byLink = await importSharedSet(other, read(sharedSetUrl(sent)), { clientName: 'By link' });
    expect(await toSharedSet(other, byLink.id)).toEqual({ ...SHARED, clientName: 'By link' });
    const byMessage = await importSharedSet(other, read(sharedSetMessage(sent)), { clientName: 'By message' });
    expect((await toSharedSet(other, byMessage.id))!.items).toEqual(SHARED.items);
  });
});

describe('findSameSet', () => {
  it('finds a set that was already saved, from the link or the message', async () => {
    expect(await findSameSet(db, SHARED)).toBeNull();
    const set = await importSharedSet(db, SHARED, { clientName: 'Tunde Bello' });
    const found = { setId: set.id, clientName: 'Tunde Bello' };
    expect(await findSameSet(db, read(sharedSetUrl(SHARED)))).toEqual(found);
    expect(await findSameSet(db, read(sharedSetMessage(SHARED)))).toEqual(found);
  });

  it('finds it under another client, and after its label, note or client was renamed', async () => {
    const set = await importSharedSet(db, SHARED, { clientName: 'Tunde B.' });
    await updateSet(db, set.id, { label: 'Agbada', note: '' });
    await updateClient(db, set.client.id!, { name: 'Mr Bello' });
    expect(await findSameSet(db, SHARED)).toEqual({ setId: set.id, clientName: 'Mr Bello' });
  });

  it.each<[string, Partial<SharedSet>]>([
    ['another day', { takenAt: TAKEN + 24 * 60 * 60 * 1000 }],
    ['another value', { items: [...SHARED.items.slice(0, 2), { key: 'Sleeve length', value: 27 }] }],
    ['fewer items', { items: SHARED.items.slice(0, 2) }],
    ['more items', { items: [...SHARED.items, { key: 'Hip', value: 40 }] }],
  ])('is not the same set with %s', async (_name, change) => {
    await importSharedSet(db, SHARED, { clientName: 'Tunde Bello' });
    expect(await findSameSet(db, { ...SHARED, ...change })).toBeNull();
  });

  it("ignores a deleted set and a deleted client's sets", async () => {
    const one = await importSharedSet(db, SHARED, { clientName: 'One' });
    await softDeleteSet(db, one.id);
    const two = await importSharedSet(db, SHARED, { clientName: 'Two' });
    await softDeleteClient(db, two.client.id!);
    expect(await findSameSet(db, SHARED)).toBeNull();
  });
});

describe('clientOptions', () => {
  it('lists every client with how many sets they have, leaving out what was deleted', async () => {
    const tunde = await createClient(db, { name: 'Tunde Bello', phone: '0803' });
    await createClient(db, { name: 'Ade' });
    const gone = await createClient(db, { name: 'Gone' });
    await softDeleteClient(db, gone.id);
    await importSharedSet(db, SHARED, { clientId: tunde.id });
    const deleted = await importSharedSet(db, SHARED, { clientId: tunde.id });
    await softDeleteSet(db, deleted.id);

    const options = await clientOptions(db);
    expect(options).toHaveLength(2);
    expect(options).toContainEqual({ id: tunde.id, name: 'Tunde Bello', phone: '0803', setCount: 1 });
    expect(options).toContainEqual(expect.objectContaining({ name: 'Ade', setCount: 0 }));
  });
});

describe('findClientByName', () => {
  it('matches however the name is typed, and never a deleted client', async () => {
    const client = await createClient(db, { name: 'Tunde Bello' });
    expect((await findClientByName(db, '  tunde BELLO '))?.id).toBe(client.id);
    expect(await findClientByName(db, 'Tunde')).toBeNull();
    expect(await findClientByName(db, ' ')).toBeNull();
    await softDeleteClient(db, client.id);
    expect(await findClientByName(db, 'Tunde Bello')).toBeNull();
  });
});
