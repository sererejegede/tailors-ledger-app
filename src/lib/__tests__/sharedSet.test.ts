import {
  parseInches,
  readSharedSet,
  readSharedSetData,
  sharedSetData,
  sharedSetLinkText,
  sharedSetMessage,
  sharedSetSummary,
  sharedSetUrl,
  type SharedSet,
} from '../sharedSet';

/** Noon, because a message carries the day only and reads back as noon. */
const TAKEN = new Date(2026, 0, 24, 12).getTime();
const NOW = new Date(2026, 5, 1).getTime();

const SET: SharedSet = {
  clientName: 'Tunde Bello',
  label: 'Wedding agbada',
  templateName: "Men's",
  takenAt: TAKEN,
  note: 'wants extra room at the tummy',
  items: [
    { key: 'Neck', value: 16.5 },
    { key: 'Chest', value: 42 },
    { key: 'Sleeve length', value: 26.75 },
    { key: 'Ease', value: 0.25 },
  ],
};
const { templateName: _, ...FROM_MESSAGE } = SET;

const read = (text: string) => {
  const result = readSharedSet(text);
  if (!result.ok) throw new Error(`not read: ${JSON.stringify(result)}`);
  return result.set;
};
/** A link holding any JSON, as a damaged or hostile one might. */
const linkTo = (json: string) => `https://x.test/import#1.${btoa(json).replace(/=+$/, '')}`;

beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

describe('sharedSetSummary', () => {
  it('names the set and says when it was measured, leaving out what it has no word for', () => {
    expect(sharedSetSummary(SET)).toBe("Wedding agbada · Men's · taken 24 Jan 2026");
    expect(sharedSetSummary({ ...SET, label: undefined, templateName: undefined })).toBe('taken 24 Jan 2026');
  });
});

describe('the link', () => {
  it('reads back into the same set', () => {
    expect(read(sharedSetUrl(SET))).toEqual(SET);
  });

  it('carries a set read from a message on to Import set', () => {
    const pasted = read(sharedSetMessage(SET));
    expect(readSharedSetData(sharedSetData(pasted))).toEqual({ ok: true, set: pasted });
  });

  it('keeps the set after the #, in characters a chat app leaves alone', () => {
    expect(sharedSetUrl(SET)).toMatch(/^https:\/\/tailors-ledger\.vercel\.app\/import#1\.[A-Za-z0-9_-]+$/);
  });

  it('keeps accents, emoji and Yoruba letters', () => {
    const set = { ...SET, clientName: 'Adébáyọ̀ Ọlá', label: 'Aṣọ òkè 🎉', note: 'line one\nline two' };
    expect(read(sharedSetUrl(set))).toEqual(set);
  });

  it('leaves out what the set does not have', () => {
    const set = { clientName: 'Amaka', takenAt: TAKEN, items: [{ key: 'Bust', value: 36 }] };
    expect(read(sharedSetUrl(set))).toEqual(set);
  });

  it('is found inside the text that is sent, and inside a pasted chat', () => {
    const text = sharedSetLinkText(SET);
    expect(text).toMatch(/^Tunde Bello's measurements: Wedding agbada \(4 items\)\. Tap to add them/);
    expect(read(`[24/01, 14:02] Kunle: ${text}\n[24/01, 14:03] Kunle: got it?`)).toEqual(SET);
  });

  it('drops the label and the plural when there is none', () => {
    const text = sharedSetLinkText({ ...SET, label: undefined, items: SET.items.slice(0, 1) });
    expect(text).toMatch(/^Tunde Bello's measurements \(1 item\)\. /);
  });

  it('refuses a link cut short at any point', () => {
    const url = sharedSetUrl(SET);
    for (let length = url.indexOf('#') + 1; length < url.length; length++) {
      expect(readSharedSet(url.slice(0, length))).toEqual({ ok: false, reason: 'incomplete' });
    }
  });

  it('says when a newer app made it', () => {
    expect(readSharedSet(sharedSetUrl(SET).replace('#1.', '#2.'))).toEqual({ ok: false, reason: 'newer' });
  });

  it.each([
    ['null', 'null'],
    ['no items', '{"c":"T","t":1,"i":[]}'],
    ['no name', '{"c":" ","t":1,"i":[["Neck",16]]}'],
    ['a value that is text', '{"c":"T","t":1,"i":[["Neck","16"]]}'],
    ['a negative value', '{"c":"T","t":1,"i":[["Neck",-1]]}'],
    ['an impossible value', '{"c":"T","t":1,"i":[["Neck",1e9]]}'],
    ['an item with no name', '{"c":"T","t":1,"i":[["",16]]}'],
    ['an item that is not a pair', '{"c":"T","t":1,"i":[null]}'],
    ['no date', '{"c":"T","i":[["Neck",16]]}'],
    ['too many items', JSON.stringify({ c: 'T', t: 1, i: Array(201).fill(['Neck', 16]) })],
  ])('refuses %s', (_name, json) => {
    expect(readSharedSet(linkTo(json))).toEqual({ ok: false, reason: 'incomplete' });
  });

  it('never dates a set in the future', () => {
    expect(read(sharedSetUrl({ ...SET, takenAt: NOW + 5000 })).takenAt).toBe(NOW);
  });
});

describe('the message', () => {
  it('reads like the paper card', () => {
    expect(sharedSetMessage(SET)).toBe(
      [
        "Tailor's Ledger measurements",
        '',
        'Client: Tunde Bello',
        'Set: Wedding agbada',
        'Taken: 24 Jan 2026',
        '',
        'Neck: 16 ½',
        'Chest: 42',
        'Sleeve length: 26 ¾',
        'Ease: ¼',
        '',
        'Note: wants extra room at the tummy',
        '',
        "To add this to Tailor's Ledger, copy this message, then tap + and Import set.",
      ].join('\n'),
    );
  });

  it('reads back into the same set, without the template', () => {
    expect(read(sharedSetMessage(SET))).toEqual(FROM_MESSAGE);
  });

  it('reads back without a label or a note', () => {
    const set = { clientName: 'Amaka', takenAt: TAKEN, items: [{ key: 'Bust', value: 36 }] };
    expect(read(sharedSetMessage(set))).toEqual(set);
  });

  it('survives a chat app changing its spaces, line ends and apostrophes', () => {
    const text = sharedSetMessage(SET).replace(/'/g, '’').replace(/\n/g, '  \r\n');
    expect(read(`[24/01, 14:02] Kunle: ${text}`)).toEqual(FROM_MESSAGE);
    expect(read(sharedSetMessage(SET).replace(/\n\n/g, '\n'))).toEqual(FROM_MESSAGE);
  });

  it('keeps a note of several lines and paragraphs', () => {
    const note = 'room at the tummy\n\nNeck: loose\ncall first';
    expect(read(sharedSetMessage({ ...SET, note })).note).toBe(note);
  });

  it('keeps items whose names look like something else', () => {
    const items = ['Set', 'Client', 'Taken', 'Note', 'Sleeve: long'].map((key) => ({ key, value: 12 }));
    expect(read(sharedSetMessage({ ...SET, label: undefined, items })).items).toEqual(items);
  });

  it('keeps a label and a note that look like a measurement', () => {
    const set = read(sharedSetMessage({ ...SET, label: '2026', note: '12' }));
    expect(set).toMatchObject({ label: '2026', note: '12', items: SET.items });
  });

  it('names the line it cannot read instead of skipping it', () => {
    const text = sharedSetMessage(SET);
    expect(readSharedSet(text.replace('Chest: 42', 'Chest: 4o'))).toEqual({
      ok: false,
      reason: 'unreadable',
      line: 'Chest: 4o',
    });
    expect(readSharedSet(text.replace('24 Jan 2026', 'last week'))).toEqual({
      ok: false,
      reason: 'unreadable',
      line: 'Taken: last week',
    });
  });

  it('is incomplete without a client or any items', () => {
    const text = sharedSetMessage(SET);
    expect(readSharedSet(text.replace('Client: Tunde Bello\n', ''))).toEqual({ ok: false, reason: 'incomplete' });
    expect(readSharedSet(text.slice(0, text.indexOf('Neck')))).toEqual({ ok: false, reason: 'incomplete' });
  });

  it('is not found in other text', () => {
    for (const text of ['', 'hello', 'https://tailors-ledger.vercel.app/']) {
      expect(readSharedSet(text)).toEqual({ ok: false, reason: 'not_found' });
    }
  });
});

describe('parseInches', () => {
  it.each([
    ['42', 42],
    ['16 ½', 16.5],
    ['16½″', 16.5],
    ['¾', 0.75],
    ['16 1/2', 16.5],
    ['3/4', 0.75],
    ['16.25', 16.25],
    ['16 ¼ in', 16.25],
    ['42"', 42],
    ['0', 0],
  ])('reads %s', (text, value) => expect(parseInches(text)).toBe(value));

  it.each(['', '″', '4o', '16.3', '16 1/8', '161/2', '3/2', '-4', '16 ½ ½', '1000', '16 17'])(
    'does not guess at "%s"',
    (text) => expect(parseInches(text)).toBeNull(),
  );
});
