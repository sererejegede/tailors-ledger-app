import { Database, Q } from '@nozbe/watermelondb';
import { Tables } from '@/db/schema';
import type MeasurementItem from '@/db/models/MeasurementItem';
import type MeasurementSet from '@/db/models/MeasurementSet';
import { isSameDay } from '@/lib/time';
import type { ClientOption } from '@/lib/importSet';
import type { SharedSet } from '@/lib/sharedSet';
import { searchClients } from './clients';
import { setItems, writeNewSet, type SetOwner } from './sets';
import { notDeleted } from './softDelete';

/**
 * Sets sent to and from other people (spec §9b). The link and message themselves are in
 * lib/sharedSet.ts; this is the store's side of them. Nothing about sharing is stored.
 */

/**
 * A set as it would be sent, or null when nothing on it has been measured. Its date is the
 * newest value's, since a set's items can be measured on different days.
 */
export async function toSharedSet(database: Database, setId: string): Promise<SharedSet | null> {
  const set = await database.get<MeasurementSet>(Tables.measurementSets).find(setId);
  const [client, all] = await Promise.all([set.client.fetch(), setItems(database, setId)]);
  const measured = all.filter((it) => it.currentValue != null);
  if (measured.length === 0) return null;
  return {
    clientName: client.name,
    label: set.label || undefined,
    templateName: set.templateNameSnapshot || undefined,
    takenAt: Math.max(...measured.map((it) => it.currentValueAt ?? it.updatedAt.getTime())),
    note: set.note || undefined,
    items: measured.map((it) => ({ key: it.key, value: it.currentValue! })),
  };
}

/**
 * Saves a set someone sent as a new set, for a client already here or a new one. Its values
 * keep the date they were measured, and it has no template of ours, only the sender's
 * template name. Throws `DuplicateClientNameError` if a new client's name is taken.
 */
export function importSharedSet(database: Database, shared: SharedSet, owner: SetOwner): Promise<MeasurementSet> {
  return writeNewSet(database, owner, {
    templateName: shared.templateName,
    label: shared.label,
    note: shared.note,
    measuredAt: shared.takenAt,
    items: shared.items.map((it, position) => ({ ...it, position })),
  });
}

/** Every client a shared set could go to, newest first, with how many sets each has. */
export async function clientOptions(database: Database): Promise<ClientOption[]> {
  const [clients, sets] = await Promise.all([
    searchClients(database, ''),
    database.get<MeasurementSet>(Tables.measurementSets).query(notDeleted).fetch(),
  ]);
  const counts = new Map<string, number>();
  for (const set of sets) counts.set(set.client.id!, (counts.get(set.client.id!) ?? 0) + 1);
  return clients.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone || undefined,
    setCount: counts.get(c.id) ?? 0,
  }));
}

export type ExistingSet = { setId: string; clientName: string };

/**
 * The set on this device with the same items, values and date, if there is one: the link was
 * opened twice, or it's the sender's own set. It looks under every client, because the set
 * may have been saved to someone other than the name it was sent with, and it ignores the
 * label and note, which may have been edited since.
 */
export async function findSameSet(database: Database, shared: SharedSet): Promise<ExistingSet | null> {
  const [first] = shared.items;
  if (!first) return null;
  // Narrow down by one measurement, then compare the few sets that have it in full.
  const candidates = await database
    .get<MeasurementItem>(Tables.measurementItems)
    .query(Q.where('key', first.key), Q.where('current_value', first.value), notDeleted)
    .fetch();

  for (const setId of new Set(candidates.map((it) => it.set.id!))) {
    const set = await database.get<MeasurementSet>(Tables.measurementSets).find(setId);
    // Deleting a client leaves its sets behind, so check both.
    if (set.deletedAt || (await set.client.fetch()).deletedAt) continue;
    const here = await toSharedSet(database, setId);
    if (here && isSameMeasurements(here, shared)) return { setId, clientName: here.clientName };
  }
  return null;
}

function isSameMeasurements(a: SharedSet, b: SharedSet): boolean {
  return (
    // By day, because a set sent as a message has no time.
    isSameDay(a.takenAt, b.takenAt) &&
    a.items.length === b.items.length &&
    a.items.every((it, i) => it.key === b.items[i].key && it.value === b.items[i].value)
  );
}
