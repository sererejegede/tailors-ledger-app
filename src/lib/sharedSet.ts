import { nowMs, formatDate, parseDate } from './time';
import { formatValue } from './units';

/**
 * One measurement set on its way to another person (spec §9b), as a link that carries the
 * whole set or as a plain message anyone can read. Both read back into the same
 * `SharedSet`. Pure: nothing here touches the store or the network. The format is in the
 * data-model doc, §3 "Shared sets".
 */

export type SharedItem = { key: string; value: number };

export type SharedSet = {
  clientName: string;
  label?: string;
  /** The sender's template, e.g. "Men's". The message leaves it out. */
  templateName?: string;
  /** When it was measured (epoch ms). A set read from a message has the day only. */
  takenAt: number;
  note?: string;
  /** Measured items only, in the set's order. */
  items: SharedItem[];
};

/**
 * Why a shared set couldn't be read. It's refused whole, never partly read: a missing
 * measurement would look like one the sender never took.
 * - `not_found`: there's no link or message in the text.
 * - `incomplete`: part of it is missing or damaged.
 * - `newer`: the link was made by a newer version of the app.
 * - `unreadable`: one line of the message makes no sense; `line` is that line.
 */
export type ReadSharedSet =
  | { ok: true; set: SharedSet }
  | { ok: false; reason: 'not_found' | 'incomplete' | 'newer' }
  | { ok: false; reason: 'unreadable'; line: string };

/** The live web app. Its links open the web app, or the phone app once Android knows them. */
const ORIGIN = 'https://tailors-ledger.vercel.app';
const VERSION = 1;
const TITLE = "Tailor's Ledger measurements";
const HELP = "To add this to Tailor's Ledger, copy this message, then tap + and Import set.";

// Far above any real set. A link comes from outside, so it can't be trusted to be sensible.
const MAX_ITEMS = 200;
const MAX_INCHES = 1000;

/** One line, no stray spaces: a name can't break the message's line-by-line layout. */
const oneLine = (text: string | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

// ── The link ────────────────────────────────────────────────────────────────

type Payload = { c: string; l?: string; m?: string; t: number; n?: string; i: [string, number][] };

/** UTF-8 → base64url. By way of percent-encoding, so it's the same on Hermes and the web. */
function encode(text: string): string {
  const bytes = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode(data: string): string {
  const bytes = atob(data.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(data.length / 4) * 4, '='));
  return decodeURIComponent(bytes.replace(/[\s\S]/g, (ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, '0')}`));
}

/** The whole set as what follows the `#` in its link: the format version, then the set. */
export function sharedSetData(set: SharedSet): string {
  const payload: Payload = {
    c: oneLine(set.clientName),
    l: oneLine(set.label) || undefined,
    m: oneLine(set.templateName) || undefined,
    t: set.takenAt,
    n: set.note?.trim() || undefined,
    i: set.items.map((it) => [oneLine(it.key), it.value]),
  };
  return `${VERSION}.${encode(JSON.stringify(payload))}`;
}

/** The set's link. Everything after the `#` stays on the phone that opens it. */
export const sharedSetUrl = (set: SharedSet): string => `${ORIGIN}/import#${sharedSetData(set)}`;

/** What *Share link* sends: whose set it is, then the link. */
export function sharedSetLinkText(set: SharedSet): string {
  const label = oneLine(set.label);
  const count = `(${set.items.length} ${set.items.length === 1 ? 'item' : 'items'})`;
  return (
    `${oneLine(set.clientName)}'s measurements${label ? `: ${label}` : ''} ${count}. ` +
    `Tap to add them to Tailor's Ledger:\n${sharedSetUrl(set)}`
  );
}

/** Under the client's name: "Wedding agbada · Men's · taken 24 Dec 2026". */
export function sharedSetSummary(set: SharedSet): string {
  return [set.label, set.templateName, `taken ${formatDate(set.takenAt)}`].filter(Boolean).join(' · ');
}

const isText = (v: unknown): v is string => typeof v === 'string';
const isOptionalText = (v: unknown): v is string | undefined => v === undefined || isText(v);
const isInches = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v < MAX_INCHES;

function readPayload(data: string): SharedSet | null {
  let p: Partial<Payload> | null;
  try {
    p = JSON.parse(decode(data));
  } catch {
    return null;
  }
  if (!p || typeof p !== 'object') return null;
  if (!isText(p.c) || !isOptionalText(p.l) || !isOptionalText(p.m) || !isOptionalText(p.n)) return null;
  if (typeof p.t !== 'number' || !(p.t > 0) || !Array.isArray(p.i)) return null;
  const items: SharedItem[] = [];
  for (const entry of p.i as unknown[]) {
    if (!Array.isArray(entry)) return null;
    const [key, value] = entry;
    if (!isText(key) || !isInches(value)) return null;
    items.push({ key, value });
  }
  return { clientName: p.c, label: p.l, templateName: p.m, takenAt: p.t, note: p.n, items };
}

// ── The message ─────────────────────────────────────────────────────────────

/** What *As a message* sends. */
export function sharedSetMessage(set: SharedSet): string {
  const label = oneLine(set.label);
  const note = set.note?.trim();
  return [
    TITLE,
    '',
    `Client: ${oneLine(set.clientName)}`,
    ...(label ? [`Set: ${label}`] : []),
    `Taken: ${formatDate(set.takenAt)}`,
    '',
    ...set.items.map((it) => `${oneLine(it.key)}: ${formatValue(it.value)}`),
    ...(note ? ['', `Note: ${note}`] : []),
    '',
    HELP,
  ].join('\n');
}

const FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '1/4': 0.25,
  '1/2': 0.5,
  '3/4': 0.75,
};

/**
 * Reads "16 ½", and what someone might type in its place ("16.5", "16 1/2", '16½"').
 * Quarters only, as in the app; anything else is null rather than a guess.
 */
export function parseInches(text: string): number | null {
  const plain = text.trim().replace(/\s*(?:″|”|"|''|in|inches)$/i, '');
  const decimal = /^\d+\.\d+$/.test(plain) ? Number(plain) : null;
  if (decimal != null) return isInches(decimal) && Number.isInteger(decimal * 4) ? decimal : null;
  const parts = /^(\d+)?(?:(?:^|\s+)([13]\/[24])|\s*([¼½¾]))?$/.exec(plain);
  if (!parts || !plain) return null;
  const fraction = parts[2] ?? parts[3];
  if (fraction && !(fraction in FRACTIONS)) return null;
  const value = Number(parts[1] ?? 0) + (fraction ? FRACTIONS[fraction] : 0);
  return isInches(value) ? value : null;
}

/** "Sleeve: long: 26 ¾" → ["Sleeve: long", "26 ¾"]: a value never holds a colon, a name might. */
function splitItem(line: string): [string, string] | null {
  const at = line.lastIndexOf(':');
  if (at < 1) return null;
  return [line.slice(0, at).trim(), line.slice(at + 1)];
}

function readMessage(text: string): ReadSharedSet {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const start = lines.findIndex((l) => /tailor.?s ledger measurements/i.test(l));
  if (start < 0) return { ok: false, reason: 'not_found' };
  const end = lines.findIndex((l, i) => i > start && /^to add this to tailor.?s ledger/i.test(l));
  const body = lines.slice(start + 1, end < 0 ? undefined : end);

  const set: SharedSet = { clientName: '', takenAt: nowMs(), items: [] };
  // Client, Set and Taken come first, in that order. After Taken (or the first line that
  // isn't one of them) every line is an item, so an item can be called "Set" or "Client".
  let i = 0;
  const header = (name: string): string | null => {
    while (i < body.length && !body[i]) i++;
    const found = body[i]?.toLowerCase().startsWith(`${name}:`);
    return found ? body[i++].slice(name.length + 1).trim() : null;
  };
  set.clientName = header('client') ?? '';
  set.label = header('set') ?? undefined;
  const taken = header('taken');
  if (taken != null) {
    const at = parseDate(taken);
    if (at == null) return { ok: false, reason: 'unreadable', line: body[i - 1] };
    set.takenAt = at;
  }

  for (; i < body.length; i++) {
    const line = body[i];
    if (!line) continue;
    const item = splitItem(line);
    const value = item && parseInches(item[1]);
    // The note comes last, after a blank line, and runs to the end. An item can be called
    // "Note" too, but it sits straight under the others.
    if (/^note:/i.test(line) && (value == null || !body[i - 1])) {
      set.note = [line.slice('note:'.length), ...body.slice(i + 1)].join('\n').trim();
      break;
    }
    if (!item || value == null) return { ok: false, reason: 'unreadable', line };
    set.items.push({ key: item[0], value });
  }
  return { ok: true, set };
}

// ── Reading either one ──────────────────────────────────────────────────────

/** Tidies a set that was read, or null when it has no name, no items or too many. */
function checked(set: SharedSet): SharedSet | null {
  const items = set.items.map((it) => ({ key: oneLine(it.key), value: it.value }));
  const clientName = oneLine(set.clientName);
  if (!clientName || items.length === 0 || items.length > MAX_ITEMS || items.some((it) => !it.key)) return null;
  return {
    clientName,
    label: oneLine(set.label) || undefined,
    templateName: oneLine(set.templateName) || undefined,
    // The sender's clock may be ahead. A value from the future would sit above every later
    // re-measure in the item's history.
    takenAt: Math.min(Math.round(set.takenAt), nowMs()),
    note: set.note?.trim() || undefined,
    items,
  };
}

/** Reads what follows the `#` in an opened link. */
export const readSharedSetData = (data: string): ReadSharedSet => readSharedSet(`/import#${data}`);

/** Reads whatever was opened or pasted: the link, the message, or a chat with one inside. */
export function readSharedSet(text: string): ReadSharedSet {
  const link = /\/import#(?:(\d+)\.)?([\w-]*)/.exec(text);
  let read: ReadSharedSet;
  if (link) {
    if (Number(link[1]) > VERSION) return { ok: false, reason: 'newer' };
    const set = Number(link[1]) === VERSION ? readPayload(link[2]) : null;
    read = set ? { ok: true, set } : { ok: false, reason: 'incomplete' };
  } else {
    read = readMessage(text);
  }
  if (!read.ok) return read;
  const set = checked(read.set);
  return set ? { ok: true, set } : { ok: false, reason: 'incomplete' };
}
