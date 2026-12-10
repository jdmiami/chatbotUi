import { expect, test } from '@playwright/test';
import { mockAi } from './aiMocks';

// Orbit on the iPhone Home Screen: the status bar sits over the top of the page. Every app leaves room
// for it. The browser here has no status bar, so the iPhone's insets are put in by hand.
const TOP = 59;

// The window each opens in: the Lab and the Writer are tabs of Movies, Live Draw and Flipbook of Draw,
// Talk and Playground of Computers.
const HOME: Record<string, string> = { lab: 'movies', writer: 'movies', livedraw: 'draw', flipbook: 'draw', ai: 'computers', playground: 'computers' };

for (const app of ['writer', 'store', 'gallery', 'make', 'lab', 'livedraw', 'flipbook', 'ai', 'playground', 'settings', 'stats']) {
  test(`${app}: nothing to read or tap under the status bar of the Home Screen app`, async ({ page }, info) => {
    test.skip(info.project.name === 'iphone-landscape', 'An iPhone on its side has no status bar.');
    await mockAi(page, 'off');
    await page.addInitScript((top) => {
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, motion: 'reduce', motionPicked: true, introSeen: true } }, version: 0 }));
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style');
        s.textContent = `:root{--safe-top:${top}px!important;--safe-bottom:34px!important}`;
        document.head.appendChild(s);
      });
    }, TOP);
    await page.goto(`/?open=${app}`);
    const win = page.locator(`.app-window[data-app="${HOME[app] ?? app}"]`);
    await expect(win).toBeVisible();
    await page.waitForTimeout(600);
    const under = await win.evaluate((w, top) => {
      const t0 = w.getBoundingClientRect().top;
      return [...w.querySelectorAll('*')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          const st = getComputedStyle(e);
          const shown = b.width > 0 && b.height > 0 && st.visibility !== 'hidden' && Number(st.opacity) > 0.1;
          const words = e.children.length === 0 && (e as HTMLElement).innerText?.trim();
          const taps = e.matches('button, a, input, [role="button"]');
          // On screen (a header tucked away above the window doesn't count) and starting under the status bar.
          return shown && (words || taps) && b.bottom > t0 && b.top - t0 < top - 1;
        })
        .map((e) => `${e.tagName}.${(e as HTMLElement).className} "${(e as HTMLElement).innerText?.slice(0, 24)}"`);
    }, TOP);
    expect(under).toEqual([]);
  });
}
