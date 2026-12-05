import { describe, expect, it } from 'vitest';
import { ago, highlight, hitsOf, splitWords, topPhrases, topWords, wordsOf } from '../../src/apps/writer/words';

const MINE = [
  'A lone astronaut walks through neon rain, anamorphic, teal and orange',
  'A lone astronaut eats noodles under neon signs, anamorphic',
  'Slow dolly through a foggy forest, anamorphic, teal and orange',
];

describe('the Writer word tools', () => {
  it('counts the words you use in how many prompts, without little words', () => {
    const top = topWords(MINE);
    expect(top[0]).toEqual({ word: 'anamorphic', count: 3 });
    expect(top.find((w) => w.word === 'neon')?.count).toBe(2);
    expect(top.some((w) => ['the', 'and', 'through', 'a'].includes(w.word))).toBe(false);
    expect(wordsOf("Rock'n’roll e-bike, 4K!")).toEqual(["rock'n'roll", 'e-bike', '4k']);
  });

  it('finds the phrases you repeat', () => {
    const ph = topPhrases(MINE).map((p) => p.word);
    expect(ph).toContain('lone astronaut');
    expect(ph).toContain('teal and orange');
    expect(ph).not.toContain('a lone');
  });

  it('highlights your words as whole words, any case, longest first', () => {
    const kw = ['neon', 'neon rain', 'Teal'];
    expect(highlight('Neon rain and neonlight, teal sky', kw)).toEqual([
      { text: 'Neon rain', k: 1 },
      { text: ' and neonlight, ' },
      { text: 'teal', k: 2 },
      { text: ' sky' },
    ]);
    expect(highlight('nothing here', [])).toEqual([{ text: 'nothing here' }]);
    expect(hitsOf('A neon sign (neon) and TEAL', kw)).toEqual([0, 2]);
    expect(hitsOf('a+b c', ['a+b'])).toEqual([0]);
  });

  it('reads typed words: commas and lines split them, no repeats', () => {
    expect(splitWords('chrome, Neon\n"velvet" ,neon, x', ['chrome'])).toEqual(['Neon', 'velvet']);
    expect(ago(new Date(Date.now() - 5 * 60_000).toISOString())).toBe('5 min ago');
  });
});
