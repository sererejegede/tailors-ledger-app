import type { ReadSharedSet } from './sharedSet';

/** The Import set screen's choices and wording (spec §9b). Pure, so it's easy to test. */

export type ClientOption = { id: string; name: string; phone?: string; setCount: number };

/** Where a shared set goes: a client already here, or a new one with this name. */
export type SaveTo = { client: ClientOption } | { newName: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The client with this name if there is one (names are unique), otherwise a new client. */
export function saveToFor(name: string, clients: ClientOption[]): SaveTo {
  const client = clients.find((c) => same(c.name, name));
  return client ? { client } : { newName: name.trim() };
}

/** The clients whose name or phone has `term` in it. Everyone when it's empty. */
export function matchClients(clients: ClientOption[], term: string): ClientOption[] {
  const t = term.trim().toLowerCase();
  return clients.filter((c) => c.name.toLowerCase().includes(t) || !!c.phone?.includes(t));
}

export function setCountLabel(count: number): string {
  if (count === 0) return 'No sets yet';
  return `${count} ${count === 1 ? 'set' : 'sets'}`;
}

/** Under the client's name: whether they're new, and what they already have. */
export function saveToLine(to: SaveTo): string {
  return 'client' in to ? `Already in your clients · ${setCountLabel(to.client.setCount)}` : 'New client';
}

type Refusal = Extract<ReadSharedSet, { ok: false }>;

/** What to say about a link that can't be read. Nothing is ever partly added. */
export function linkRefusal(reason: Refusal['reason']): { title: string; body: string } {
  if (reason === 'newer') {
    return {
      title: 'This link needs a newer app',
      body: 'It was made with a newer version of Tailor’s Ledger, so nothing was added. Update the app, then open the link again.',
    };
  }
  return {
    title: 'This link isn’t complete',
    body: 'Part of it is missing, so nothing was added. Ask for it to be sent again, or ask for it as a message.',
  };
}

/** Under the box, when what was pasted can't be read. The text stays there to be fixed. */
export function pasteRefusal(refusal: Refusal): string {
  switch (refusal.reason) {
    case 'not_found':
      return 'There’s no set in this. Copy the whole link or message, then paste it again.';
    case 'incomplete':
      return 'Part of it is missing. Copy the whole link or message, then paste it again.';
    case 'newer':
      return 'It was made with a newer version of Tailor’s Ledger. Update the app, then try again.';
    case 'unreadable':
      return `This line can’t be read: “${refusal.line}”. Fix it here, or ask for it to be sent again.`;
  }
}
