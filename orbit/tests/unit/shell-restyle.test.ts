/**
 * The Style Changer is part of Make: asking for it opens Make (and its restyle screen), and a split
 * saved with it shows Make instead of a window that is no longer on the menu.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('Style Changer inside Make', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
  });

  it('launching the Style Changer opens Make and asks for the restyle screen', async () => {
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().restyle).toBe(0);
    useShell.getState().launch('style');
    const s = useShell.getState();
    expect(s.activeApp).toBe('make');
    expect(s.openApps).toContain('make');
    expect(s.openApps).not.toContain('style');
    expect(s.restyle).toBe(1);
    useShell.getState().launch('make');
    expect(useShell.getState().restyle).toBe(1);
  });

  it('a saved split with the Style Changer shows Make', async () => {
    localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { split: { enabled: true, left: 'style', right: 'agent', ratio: 0.5 } }, version: 0 }));
    const { useShell } = await import('../../src/state/shell');
    const { split } = useShell.getState();
    expect(split).toMatchObject({ enabled: false, left: 'make', right: 'agent', ratio: 0.5 });
  });

  it('a saved split that would show Make twice goes back to the default pair', async () => {
    localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { split: { enabled: false, left: 'make', right: 'style', ratio: 0.5 } }, version: 0 }));
    const { useShell } = await import('../../src/state/shell');
    const { split } = useShell.getState();
    expect(split.left).not.toBe(split.right);
    expect([split.left, split.right]).not.toContain('style');
  });
});
