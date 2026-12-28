import { linkRefusal, matchClients, pasteRefusal, saveToFor, saveToLine, type ClientOption } from '../importSet';

const TUNDE: ClientOption = { id: 'a', name: 'Tunde Bello', phone: '0803 555 0142', setCount: 2 };
const ADE: ClientOption = { id: 'b', name: 'Ade Okafor', setCount: 0 };
const CLIENTS = [TUNDE, ADE];

describe('saveToFor', () => {
  it('goes to the client with the same name, however it is typed', () => {
    expect(saveToFor(' tunde BELLO ', CLIENTS)).toEqual({ client: TUNDE });
  });

  it('is a new client when only part of the name matches', () => {
    expect(saveToFor(' Tunde ', CLIENTS)).toEqual({ newName: 'Tunde' });
  });
});

describe('saveToLine', () => {
  it('says who is new and how many sets the others have', () => {
    expect(saveToLine({ newName: 'Tunde' })).toBe('New client');
    expect(saveToLine({ client: TUNDE })).toBe('Already in your clients · 2 sets');
    expect(saveToLine({ client: { ...TUNDE, setCount: 1 } })).toBe('Already in your clients · 1 set');
    expect(saveToLine({ client: ADE })).toBe('Already in your clients · No sets yet');
  });
});

describe('matchClients', () => {
  it('finds by name or phone, and lists everyone before anything is typed', () => {
    expect(matchClients(CLIENTS, 'OKA')).toEqual([ADE]);
    expect(matchClients(CLIENTS, '0803')).toEqual([TUNDE]);
    expect(matchClients(CLIENTS, '  ')).toEqual(CLIENTS);
    expect(matchClients(CLIENTS, 'zzz')).toEqual([]);
  });
});

describe('linkRefusal', () => {
  it('tells a damaged link from one a newer app made', () => {
    expect(linkRefusal('incomplete').title).toBe('This link isn’t complete');
    expect(linkRefusal('newer').title).toBe('This link needs a newer app');
  });
});

describe('pasteRefusal', () => {
  it('quotes the line it could not read, so it can be fixed in place', () => {
    expect(pasteRefusal({ ok: false, reason: 'unreadable', line: 'Chest: 4x' })).toContain('“Chest: 4x”');
  });

  it('says what is wrong with anything else', () => {
    expect(pasteRefusal({ ok: false, reason: 'not_found' })).toContain('no set in this');
    expect(pasteRefusal({ ok: false, reason: 'incomplete' })).toContain('Part of it is missing');
    expect(pasteRefusal({ ok: false, reason: 'newer' })).toContain('newer version');
  });
});
