import { describe, expect, it } from 'vitest';
import { composeStylePrompt } from '../../src/services/ai/Styles';
import { composeStylePrompt as siteCompose } from '../../../lib/styleChanger';

// Orbit's Style Changer writes each job with the same words as the site's (lib/styleChanger.ts) and Simple's.
describe('Style Changer words', () => {
  const cases = [
    { product: 'a perfume bottle', look: 'a luxury advert', words: 'gold dust', fromPhoto: 'warm dusk light' },
    { product: '', look: '', words: 'neon\n\n  glow', fromPhoto: '' },
    { product: 'mug' },
    { product: 'x'.repeat(300), look: 'y'.repeat(900), words: 'z'.repeat(900), fromPhoto: 'w'.repeat(900) },
  ];
  it('match the site, case by case', () => {
    for (const c of cases) expect(composeStylePrompt(c)).toBe(siteCompose(c));
  });
  it('keep the product first and the look after', () => {
    const p = composeStylePrompt({ product: 'red sneakers', look: 'anime' });
    expect(p.startsWith('A product video of red sneakers. Keep the product recognisable')).toBe(true);
    expect(p).toContain('Restyle the whole video as anime.');
    expect(composeStylePrompt({ product: 'red sneakers' })).toBe('');
  });
});
