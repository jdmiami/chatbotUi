// The Style Changer (lib/styleChanger.ts): its looks, the words each job is written with, and the
// checks on saved looks. Run with: npm run test:site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STYLE_PRESETS, cleanSaved, composeStylePrompt, productLead } from '../../lib/styleChanger.ts';

test('every ready-made look has its own id, a name, words and two tile colours', () => {
  const ids = new Set(STYLE_PRESETS.map((s) => s.id));
  assert.equal(ids.size, STYLE_PRESETS.length);
  assert.ok(STYLE_PRESETS.length >= 12);
  for (const s of STYLE_PRESETS) {
    assert.ok(s.name && s.blurb && s.prompt.length > 30, s.id);
    assert.ok(s.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c)), s.id);
  }
});

test('the product stays itself; the look, your words and a photo’s look follow in that order', () => {
  assert.match(productLead('red sneakers'), /^A product video of red sneakers\. Keep the product recognisable/);
  assert.match(productLead(''), /^A product video\. Keep the product recognisable/);
  const p = composeStylePrompt({ product: 'a perfume bottle', look: 'LOOK', words: 'WORDS', fromPhoto: 'PHOTO' });
  assert.match(p, /^A product video of a perfume bottle\./);
  assert.ok(p.indexOf('LOOK') < p.indexOf('WORDS') && p.indexOf('WORDS') < p.indexOf('PHOTO'));
  assert.match(p, /Restyle the whole video as LOOK; WORDS; PHOTO\. Smooth, steady motion/);
  // No look at all: nothing to make.
  assert.equal(composeStylePrompt({ product: 'a mug' }), '');
  // Line breaks and runs of spaces are flattened; it stays under 2000 characters.
  assert.equal(composeStylePrompt({ words: 'neon\n\n  glow' }).includes('neon glow'), true);
  assert.ok(composeStylePrompt({ look: 'x'.repeat(5000), words: 'y'.repeat(5000), fromPhoto: 'z'.repeat(5000) }).length <= 2000);
});

test('saved looks: only whole ones are kept, ids are plain and unique, at most 40', () => {
  const kept = cleanSaved([
    { id: 'a1', name: 'Mine', prompt: 'gold and black', colors: ['#000000', '#ffcc00'], at: 5 },
    { id: 'a1', name: 'Again', prompt: 'dup' },
    { id: 'b<script>', name: 'B', prompt: 'blue', colors: ['red', 'blue'] },
    { id: 'c', name: '', prompt: 'no name' },
    { id: 'd', name: 'No words', prompt: '   ' },
    'nonsense',
    null,
  ]);
  assert.deepEqual(kept.map((s) => s.id), ['a1', 'bscript']);
  assert.deepEqual(kept[1].colors, ['#3a3550', '#8b9cff'], 'bad colours fall back');
  assert.equal(cleanSaved('x').length, 0);
  const many = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, prompt: 'p' }));
  assert.equal(cleanSaved(many).length, 40);
});
