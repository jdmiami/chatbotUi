/**
 * Apps that live inside another one: the Style Changer in Make (asking for it opens Make on its restyle
 * screen), and soReal, the Lab and the Writer in Movies (asking for one opens Movies on that tab). A
 * split saved with one shows the app it lives in instead of a window that is no longer on the menu.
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

  it('soReal, the Lab and the Writer open Movies on their tab; Movies itself keeps the tab', async () => {
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().moviesTab).toBe('soreal');
    useShell.getState().launch('lab');
    expect(useShell.getState()).toMatchObject({ activeApp: 'movies', moviesTab: 'lab' });
    useShell.getState().launch('writer');
    expect(useShell.getState()).toMatchObject({ activeApp: 'movies', moviesTab: 'writer' });
    useShell.getState().launch('movies');
    expect(useShell.getState().moviesTab).toBe('writer');
    expect(useShell.getState().openApps.filter((a) => a === 'movies')).toHaveLength(1);
    expect(useShell.getState().openApps.some((a) => a === 'soreal' || a === 'lab' || a === 'writer')).toBe(false);
  });

  it('a saved split with soReal or the Writer shows Movies', async () => {
    localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { split: { enabled: false, left: 'editor', right: 'writer', ratio: 0.5 } }, version: 0 }));
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().split).toMatchObject({ left: 'editor', right: 'movies' });
  });

  it('Live Draw and Flipbook open Draw on their tab; Draw itself keeps the tab', async () => {
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().drawTab).toBe('livedraw');
    useShell.getState().launch('flipbook');
    expect(useShell.getState()).toMatchObject({ activeApp: 'draw', drawTab: 'flipbook' });
    useShell.getState().launch('draw');
    expect(useShell.getState().drawTab).toBe('flipbook');
    useShell.getState().launch('livedraw');
    expect(useShell.getState()).toMatchObject({ activeApp: 'draw', drawTab: 'livedraw' });
    expect(useShell.getState().openApps.filter((a) => a === 'draw')).toHaveLength(1);
    expect(useShell.getState().openApps.some((a) => a === 'livedraw' || a === 'flipbook')).toBe(false);
  });

  it('a saved split with Live Draw and Flipbook (both in Draw now) goes back to the default pair', async () => {
    localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { split: { enabled: false, left: 'livedraw', right: 'flipbook', ratio: 0.5 } }, version: 0 }));
    const { useShell } = await import('../../src/state/shell');
    const { split } = useShell.getState();
    expect(split.left).not.toBe(split.right);
    expect([split.left, split.right]).not.toContain('livedraw');
    expect([split.left, split.right]).not.toContain('flipbook');
  });

  it('Talk and the machine pages open Computers on their tab; Computers opens on Talk', async () => {
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().computersTab).toBe('ai');
    useShell.getState().launch('windows');
    expect(useShell.getState()).toMatchObject({ activeApp: 'computers', computersTab: 'windows' });
    useShell.getState().launch('computers');
    expect(useShell.getState().computersTab).toBe('windows');
    useShell.getState().launch('ai');
    expect(useShell.getState()).toMatchObject({ activeApp: 'computers', computersTab: 'ai' });
    expect(useShell.getState().openApps).toEqual(['computers']);
  });

  it('a saved split with Talk shows Computers', async () => {
    localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { split: { enabled: false, left: 'ai', right: 'editor', ratio: 0.5 } }, version: 0 }));
    const { useShell } = await import('../../src/state/shell');
    expect(useShell.getState().split).toMatchObject({ left: 'computers', right: 'editor' });
  });
});
