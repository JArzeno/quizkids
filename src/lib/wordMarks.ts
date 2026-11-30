import type { WordEntry } from '@/lib/words';

/**
 * Exercises for the language olympiad: put the accents and s/c/z back in a word ("tilde"), and put accents, capitals
 * and punctuation back in a paragraph ("punct"). Both are checked here, letter by letter.
 */

const nfc = (s: string) => s.normalize('NFC');
/** Drops acute accents only, so ñ and ü stay */
const unaccent = (s: string) => s.normalize('NFD').replace(/́/g, '').normalize('NFC');
const accentOn = (c: string) => nfc(c + '́');
const isVowel = (c: string) => /^[aeiouáéíóú]$/i.test(c);

/** Most words in a "punct" round: every card is a whole paragraph */
export const MAX_PUNCT_WORDS = 10;

// ---- word: accents and s / c / z -------------------------------------------------------------------------------

export type Sibilant = 's' | 'c' | 'z';
export const SIBILANTS: Sibilant[] = ['s', 'c', 'z'];

export type Slot =
  /** A letter that never changes (consonants, ü, spaces…) */
  | { kind: 'fixed'; ch: string }
  /** A vowel the kid may put an accent on */
  | { kind: 'vowel'; ch: string }
  /** An s, z or soft c: the kid picks which one */
  | { kind: 'sib'; ch: string };

/** The word cut into letters the kid fills in: every s, z and soft c is a blank, every vowel can take an accent */
export function wordSlots(word: string): Slot[] {
  const chars = Array.from(nfc(word));
  return chars.map((ch, i) => {
    const low = unaccent(ch).toLowerCase();
    if (isVowel(low)) return { kind: 'vowel', ch };
    if (low === 's' || low === 'z') return { kind: 'sib', ch };
    // c sounds like s only before e / i ("cena", "cielo"); "casa", "cc" first c and "ch" are not blanks
    if (low === 'c' && /^[eiéí]$/i.test(unaccent(chars[i + 1] || ''))) return { kind: 'sib', ch };
    return { kind: 'fixed', ch };
  });
}

/** What the kid has chosen so far: a letter for each blank, an accent flag for each vowel */
export interface SlotAnswer { sib: Record<number, Sibilant>; accent: Record<number, boolean> }

const likeCase = (like: string, c: string) => (like !== like.toLowerCase() ? c.toUpperCase() : c);

/** One letter of the word as the kid has it now ('_' for a blank not chosen yet) */
export function slotChar(slot: Slot, i: number, a: SlotAnswer): string {
  if (slot.kind === 'sib') return a.sib[i] ? likeCase(slot.ch, a.sib[i]) : '_';
  if (slot.kind === 'vowel') return a.accent[i] ? accentOn(unaccent(slot.ch)) : unaccent(slot.ch);
  return slot.ch;
}

export const slotsText = (slots: Slot[], a: SlotAnswer) => slots.map((s, i) => slotChar(s, i, a)).join('');

/** The first blank at or after `from` that is still empty (wraps around), or -1 */
export function nextBlank(slots: Slot[], a: SlotAnswer, from: number): number {
  for (let k = 0; k < slots.length; k++) {
    const i = (from + k) % slots.length;
    if (slots[i].kind === 'sib' && !a.sib[i]) return i;
  }
  return -1;
}

export const allBlanksFilled = (slots: Slot[], a: SlotAnswer) => slots.every((s, i) => s.kind !== 'sib' || !!a.sib[i]);

/** True when the word the kid built is the word (capitals only count when the word has them) */
export const isWordRight = (word: string, built: string) => nfc(word).toLowerCase() === nfc(built).toLowerCase();

// ---- paragraph: accents, capitals and punctuation --------------------------------------------------------------

/** One word of a paragraph with what goes around it */
export interface PWord {
  /** The word as written: capitals and accents in place */
  w: string;
  /** '¿' or '¡' right before it */
  before: '' | '¿' | '¡';
  /** ',', '.', '!' or '?' right after it */
  after: '' | ',' | '.' | '!' | '?';
  /** The paragraph ends here (punto y aparte) */
  br: boolean;
}

export type Before = PWord['before'];
export type After = PWord['after'];
export const BEFORE_MARKS: Before[] = ['¿', '¡'];
export const AFTER_MARKS: After[] = [',', '.', '!', '?'];

/**
 * Cleans a paragraph to the marks the exercise teaches: , . ! ? ¡ ¿ and line breaks between paragraphs. Colons and
 * semicolons become commas, quotes, brackets and dashes go, repeated marks collapse.
 */
export function sanitizeParagraph(raw: string): string {
  return nfc(raw)
    .replace(/\r/g, '')
    .replace(/[;:]/g, ',')
    .replace(/[…]|\.{2,}/g, '.')
    .replace(/[—–]/g, ' ')
    .replace(/[“”«»"'‘’´`()\[\]{}*_#<>/\\|]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/([.,!?¡¿])\1+/g, '$1')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** A paragraph → its words with their marks. Paragraphs are separated by a line break. */
export function parseParagraph(text: string): PWord[] {
  const out: PWord[] = [];
  const paragraphs = sanitizeParagraph(text).split('\n').map((p) => p.trim()).filter(Boolean);
  paragraphs.forEach((p, pi) => {
    p.split(/\s+/).forEach((chunk, ci, arr) => {
      const m = chunk.match(/^([¿¡]?)(.*?)([.,!?]?)$/u);
      if (!m) return;
      const core = m[2].replace(/[^\p{L}\p{N}]/gu, '');
      if (!core) return;
      const [first, ...rest] = Array.from(core);
      // Capitals only mark the start of a name or sentence: a word with more is written with just the first
      const w = rest.some((c) => c !== c.toLowerCase()) ? first + rest.join('').toLowerCase() : core;
      out.push({ w, before: m[1] as Before, after: m[3] as After, br: ci === arr.length - 1 && pi < paragraphs.length - 1 });
    });
  });
  return out;
}

/** The paragraph as it should read */
export function paragraphText(words: PWord[]): string {
  return words.map((x) => x.before + x.w + x.after + (x.br ? '\n' : ' ')).join('').trim();
}

/** The word as the kid starts: lowercase, no accent */
export const bareWord = (w: string) => unaccent(w).toLowerCase();

/** What the kid has done to one word */
export interface WordMarks {
  cap: boolean;
  /** Index of the vowel carrying the accent, or -1 */
  accent: number;
  before: Before;
  after: After;
  br: boolean;
}

export const blankMarks = (): WordMarks => ({ cap: false, accent: -1, before: '', after: '', br: false });

/** The word the kid has built from its marks */
export function markedWord(w: string, m: WordMarks): string {
  const chars = Array.from(bareWord(w));
  const out = chars.map((c, i) => (i === m.accent && isVowel(c) ? accentOn(c) : c));
  if (m.cap && out.length) out[0] = out[0].toUpperCase();
  return out.join('');
}

export type MarkKind = 'caps' | 'accents' | 'signs' | 'paragraphs';

/** The kinds of mistake in one word (empty when the word is right) */
export function wordMistakes(want: PWord, m: WordMarks): MarkKind[] {
  const out: MarkKind[] = [];
  const chars = Array.from(nfc(want.w));
  if ((chars[0] !== undefined && chars[0] !== chars[0].toLowerCase()) !== m.cap) out.push('caps');
  if (chars.findIndex((c) => c !== unaccent(c)) !== m.accent) out.push('accents');
  if (want.before !== m.before || want.after !== m.after) out.push('signs');
  if (want.br !== m.br) out.push('paragraphs');
  return out;
}

export interface ParagraphCheck {
  /** Mistakes of each kind over the whole paragraph */
  counts: Record<MarkKind, number>;
  total: number;
  /** Per word: what is wrong with it */
  wrong: MarkKind[][];
}

export function checkParagraph(want: PWord[], marks: WordMarks[]): ParagraphCheck {
  const counts: Record<MarkKind, number> = { caps: 0, accents: 0, signs: 0, paragraphs: 0 };
  const wrong = want.map((x, i) => {
    const bad = wordMistakes(x, marks[i] || blankMarks());
    bad.forEach((k) => { counts[k]++; });
    return bad;
  });
  return { counts, total: counts.caps + counts.accents + counts.signs + counts.paragraphs, wrong };
}

/** A paragraph given as a word-list entry long enough to be one already (no need to ask the AI for another) */
export const isParagraphEntry = (e: WordEntry) => e.w.length >= 90 && /\s/.test(e.w);

/** A paragraph item of a round: the entry and the paragraph written for it */
export interface PunctItem extends WordEntry { text: string }

/** True when `text` uses the entry's word (or sentence) exactly as spelled */
export function usesEntry(e: WordEntry, text: string): boolean {
  const esc = nfc(e.w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${esc}(?![\\p{L}])`, 'iu').test(nfc(text));
}

/** Labels of the mistake kinds, in Spanish and English */
export const MARK_LABELS: Record<MarkKind, { en: string; es: string; emoji: string }> = {
  caps: { en: 'Capital letters', es: 'Mayúsculas', emoji: 'Aa' },
  accents: { en: 'Accents', es: 'Tildes', emoji: '´' },
  signs: { en: 'Commas and signs', es: 'Comas y signos', emoji: '¿!' },
  paragraphs: { en: 'New paragraphs', es: 'Punto y aparte', emoji: '¶' },
};
