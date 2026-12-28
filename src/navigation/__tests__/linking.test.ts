import { getActionFromState } from '@react-navigation/core';
import { linking } from '../linking';

// The path functions are core's; the native package around them needs React Native.
jest.mock('@react-navigation/native', () => jest.requireActual('@react-navigation/core'));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `tailorsledger://${path}` }));

const DATA = '1.eyJjIjoiVHVuZGUifQ';
const stateFor = (path: string) => linking.getStateFromPath!(path, linking.config as never)!;
const pathFor = (state: ReturnType<typeof stateFor>) => linking.getPathFromState!(state, linking.config as never);

afterEach(() => window.history.replaceState(null, '', '/'));

describe("a shared set's link", () => {
  it('opens Import set above the Clients home, so Back has somewhere to go', () => {
    const { routes, index } = stateFor(`import#${DATA}`);
    expect(routes.map((r) => r.name)).toEqual(['Tabs', 'ImportSet']);
    expect(index).toBe(1);
    expect(routes[1].params).toEqual({ data: DATA });
  });

  it("reads the set from the address bar on the web, where the path doesn't have it", () => {
    window.history.replaceState(null, '', `/import#${DATA}`);
    expect(stateFor('/import').routes[1].params).toEqual({ data: DATA });
    // Some apps add their own tracking to a link.
    expect(stateFor('/import?fbclid=x').routes[1].params).toEqual({ data: DATA });
  });

  it('opens with nothing to read when the link lost its end', () => {
    expect(stateFor('/import').routes[1].params).toEqual({ data: '' });
  });

  it('never puts the set in the part of the address a server sees', () => {
    const [seen, hidden] = pathFor(stateFor(`import#${DATA}`)).split('#');
    expect(seen).toBe('/import');
    expect(hidden).toBe(DATA);
  });

  it('leaves a set already in the address bar for the navigator to keep, not adding it twice', () => {
    window.history.replaceState(null, '', `/import#${DATA}`);
    expect(pathFor(stateFor('/import'))).toBe('/import');
  });

  it('replaces a broken link in the address bar with the set that was pasted instead', () => {
    const pasted = stateFor(`import#${DATA}`);
    window.history.replaceState(null, '', '/import#1.broken');
    expect(pathFor(pasted)).toBe(`/import#${DATA}`);
  });

  it('opens on top of what is already there, so a session in progress is kept', () => {
    const action = getActionFromState(stateFor(`import#${DATA}`), linking.config as never);
    expect(action).toMatchObject({ type: 'NAVIGATE', payload: { name: 'ImportSet', params: { data: DATA } } });
  });
});

describe('other addresses', () => {
  it('are left as they were', () => {
    const state = stateFor('/client/abc');
    expect(state.routes[state.routes.length - 1]).toMatchObject({ name: 'ClientDetail', params: { clientId: 'abc' } });
    expect(pathFor(state)).toBe('/client/abc');
  });
});
