/**
 * The Writer's word tools: the words and phrases you use most in your prompts, which of your words a
 * prompt has, and a prompt split into plain text and highlighted words.
 */

/** Little words that say nothing about a scene. */
const STOP = new Set(
  (
    'a an the and or but if of to in on at by for from with without into onto over under up down out off as is are was were be been being ' +
    'it its it’s this that these those there here then than so very just only also too not no yes can will would should could may might ' +
    'has have had do does did doing done get gets got make makes made his her hers him he she they them their theirs we us our you your ' +
    'i me my mine who whom whose which what when where why how all any each every some more most much many few other another such ' +
    'one two three while through between behind around near next like same own about against along across after before again once'
  ).split(/\s+/),
);

/** The words in a prompt, lower case (letters, digits, inner apostrophes and hyphens). */
export function wordsOf(text: string): string[] {
  return (String(text).toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).map((w) => w.replace(/’/g, "'"));
}

const useful = (w: string) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w);

export interface WordCount {
  word: string;
  /** How many prompts have it. */
  count: number;
}

/** The words you use most: in how many of your prompts each one shows up, most first. */
export function topWords(prompts: string[], max = 60): WordCount[] {
  const counts = new Map<string, number>();
  for (const p of prompts) for (const w of new Set(wordsOf(p).filter(useful))) counts.set(w, (counts.get(w) ?? 0) + 1);
  return [...counts]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, max);
}

/** Two- and three-word phrases you repeat (in at least two prompts), most first. */
export function topPhrases(prompts: string[], max = 20): WordCount[] {
  const counts = new Map<string, number>();
  for (const p of prompts) {
    const seen = new Set<string>();
    const ws = wordsOf(p);
    for (let n = 2; n <= 3; n++) {
      for (let i = 0; i + n <= ws.length; i++) {
        const part = ws.slice(i, i + n);
        // Not starting or ending on a little word ("in the", "a red").
        if (!useful(part[0]) || !useful(part[n - 1])) continue;
        seen.add(part.join(' '));
      }
    }
    for (const ph of seen) counts.set(ph, (counts.get(ph) ?? 0) + 1);
  }
  const list = [...counts].filter(([, c]) => c >= 2).map(([word, count]) => ({ word, count }));
  // A two-word phrase that only ever shows up inside one longer phrase is left out.
  const out = list.filter((a) => !list.some((b) => b !== a && b.count === a.count && b.word.includes(a.word)));
  return out.sort((a, b) => b.count - a.count || b.word.length - a.word.length).slice(0, max);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A matcher for your words, longest first, as whole words, any case (null: no words). */
export function matcherFor(keywords: string[]): RegExp | null {
  const list = [...new Set(keywords.map((k) => k.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!list.length) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(${list.map(escapeRe).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
}

/** Which of your words (their index in `keywords`) a prompt has. */
export function hitsOf(text: string, keywords: string[]): number[] {
  const re = matcherFor(keywords);
  if (!re) return [];
  const found = new Set<number>();
  for (const m of String(text).matchAll(re)) {
    const i = keywords.findIndex((k) => k.trim().toLowerCase() === m[1].toLowerCase());
    if (i >= 0) found.add(i);
  }
  return [...found].sort((a, b) => a - b);
}

export interface Part {
  text: string;
  /** Index of the word in `keywords` (its highlight colour); undefined: plain text. */
  k?: number;
}

/** A prompt in parts: plain text, and each of your words marked with its index. */
export function highlight(text: string, keywords: string[]): Part[] {
  const re = matcherFor(keywords);
  const s = String(text);
  if (!re) return [{ text: s }];
  const out: Part[] = [];
  let last = 0;
  for (const m of s.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: s.slice(last, at) });
    out.push({ text: m[0], k: keywords.findIndex((k) => k.trim().toLowerCase() === m[1].toLowerCase()) });
    last = at + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

/** Your words from what was typed: split on commas and new lines, trimmed, no repeats (any case). */
export function splitWords(typed: string, have: string[] = []): string[] {
  const seen = new Set(have.map((w) => w.toLowerCase()));
  const out: string[] = [];
  for (const raw of typed.split(/[,\n]/)) {
    const w = raw.trim().replace(/^["'“”]+|["'“”]+$/g, '').slice(0, 60);
    if (w.length < 2 || seen.has(w.toLowerCase())) continue;
    seen.add(w.toLowerCase());
    out.push(w);
  }
  return out;
}

/** How long ago, in plain words. */
export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (!Number.isFinite(s)) return '';
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}
