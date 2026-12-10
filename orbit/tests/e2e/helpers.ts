import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

/**
 * What a text box holds. On iPhone and iPad projects Orbit's boxes are plain editable blocks (ui/TextArea.tsx),
 * not <input>/<textarea>, so Playwright's toHaveValue can't read them; both kinds expose `.value`.
 */
export const valueOf = (box: Locator) => box.evaluate((el) => String((el as unknown as { value?: string }).value ?? ''));
export async function expectValue(box: Locator, expected: string | RegExp, opts: { timeout?: number } = {}) {
  await expect.poll(() => valueOf(box), opts).toEqual(expected instanceof RegExp ? expect.stringMatching(expected) : expected);
}
export async function expectNotValue(box: Locator, unwanted: string, opts: { timeout?: number } = {}) {
  await expect.poll(() => valueOf(box), opts).not.toEqual(unwanted);
}

/** Fresh app with the first-run sheet dismissed. Collects page errors so tests can assert none happened. */
export async function openOrbit(page: Page, opts: { keepIntro?: boolean } = {}) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // The static preview has no web app: Orbit's sign-in check gets a 404 and falls back to demo mode.
    if (m.type() === 'error' && !m.text().includes('404 (Not Found)')) errors.push(`console: ${m.text()}`);
  });
  // Layout tests measure settled screens: start with Motion off unless a test saved its own settings.
  await page.addInitScript(() => {
    if (!localStorage.getItem('orbit:shell:v1')) {
      localStorage.setItem('orbit:shell:v1', JSON.stringify({ state: { settings: { orb: false, motion: 'reduce', motionPicked: true } }, version: 0 }));
    }
  });
  await page.goto('/');
  if (!opts.keepIntro) {
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  return errors;
}

export const isTablet = (testInfo: TestInfo) => testInfo.project.name.startsWith('ipad');

/** The Index's title for each app (Orbit 0.5's contents page, shell/o5/IndexMenu.tsx). */
const INDEX_TITLES = {
  computers: 'Computers',
  // Tabs of Computers (openApp opens Computers on them).
  ai: 'Computers',
  playground: 'Computers',
  vscode: 'Computers',
  desktop: 'Computers',
  windows: 'Computers',
  make: 'Make',
  gallery: 'Gallery',
  draw: 'Draw',
  // Tabs of Draw (openApp opens Draw on them).
  livedraw: 'Draw',
  flipbook: 'Draw',
  store: 'Store',
  movies: 'Movies',
  // Tabs of Movies (openApp opens Movies on them).
  soreal: 'Movies',
  lab: 'Movies',
  writer: 'Movies',
  editor: 'Code',
  terminal: 'Terminal',
  agent: 'Antigravity',
  openstudio: 'Open Studio',
  stats: 'Stats',
  settings: 'Settings',
} as const;
export type OrbitApp = keyof typeof INDEX_TITLES;

/** The line at the bottom of the screen ("Index"; inside an app, "Index. Swipe up to go home."). */
export function indexButton(page: Page) {
  return page.getByRole('button', { name: /^Index/ });
}

/** Open the Index (the full-screen contents page) from the line at the bottom. */
export async function openIndex(page: Page) {
  const index = page.getByRole('dialog', { name: 'Index' });
  if (!(await index.isVisible())) await indexButton(page).click();
  await expect(index).toBeVisible();
  return index;
}

const MOVIE_TABS = { soreal: 'soReal', lab: 'Lab', writer: 'Writer' } as const;
type MoviesTab = keyof typeof MOVIE_TABS;
const DRAW_TABS = { livedraw: 'Live Draw', flipbook: 'Flipbook' } as const;
type DrawTab = keyof typeof DRAW_TABS;
const COMPUTER_TABS = { ai: 'Talk', playground: 'Playground', vscode: 'VS Code', desktop: 'Linux', windows: 'Windows' } as const;
type ComputersTab = keyof typeof COMPUTER_TABS;

/** A Movies tab (soReal, the Lab or the Writer): the part of the Movies window that holds it. */
export function moviesTab(page: Page, tab: MoviesTab) {
  return page.locator(`.app-window[data-app="movies"] #mv-pane-${tab}`);
}

/** A Draw tab (Live Draw or Flipbook): the part of the Draw window that holds it. */
export function drawTab(page: Page, tab: DrawTab) {
  return page.locator(`.app-window[data-app="draw"] #dr-pane-${tab}`);
}

/** A Computers tab (Talk, Playground, VS Code, Linux or Windows): the part of the Computers window that holds it. */
export function computersTab(page: Page, tab: ComputersTab) {
  return page.locator(`.app-window[data-app="computers"] #cp-pane-${tab}`);
}

/** Open an app from the Index (or leave it as it is if it is already on screen). soReal, the Lab and
 * the Writer open Movies on their tab; Live Draw and Flipbook open Draw on theirs; Talk and the
 * machine pages open Computers on theirs. */
export async function openApp(page: Page, id: OrbitApp) {
  if (id in COMPUTER_TABS) {
    const computers = await openApp(page, 'computers');
    await computers.getByRole('tab', { name: COMPUTER_TABS[id as ComputersTab], exact: true }).click();
    const pane = computersTab(page, id as ComputersTab);
    await expect(pane).toBeVisible();
    return pane;
  }
  if (id in MOVIE_TABS) {
    const movies = await openApp(page, 'movies');
    await movies.getByRole('tab', { name: MOVIE_TABS[id as MoviesTab] }).click();
    const pane = moviesTab(page, id as MoviesTab);
    await expect(pane).toBeVisible();
    return pane;
  }
  if (id in DRAW_TABS) {
    const draw = await openApp(page, 'draw');
    await draw.getByRole('tab', { name: DRAW_TABS[id as DrawTab] }).click();
    const pane = drawTab(page, id as DrawTab);
    await expect(pane).toBeVisible();
    return pane;
  }
  const win = page.locator(`.app-window[data-app="${id}"]`);
  // On screen = placed full (or in split view); a window still fading out after another app took over is not.
  if ((await win.count()) && /^(full|split)/.test((await win.getAttribute('data-placement')) ?? '')) return win;
  const index = await openIndex(page);
  const title = INDEX_TITLES[id].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await index.locator('.o5-index-list').getByRole('button', { name: new RegExp(`^\\d+\\s+${title}\\b`) }).click();
  await expect(index).toHaveCount(0);
  await expect(win).toHaveAttribute('data-placement', /^(full|split)/);
  await expect(win).toBeVisible();
  return win;
}

/** Back home (the ring), through the Index. */
export async function goHome(page: Page) {
  const index = await openIndex(page);
  await index.locator('.o5-index-list').getByRole('button', { name: /^00\s+Home/ }).click();
  await expect(index).toHaveCount(0);
  await expect(page.getByRole('main', { name: 'Home' })).toHaveAttribute('data-hidden', 'false');
}

/** On the ring home: turn until the named room is at the front (as the arrow buttons do), then open it. */
export async function openRoom(page: Page, name: string) {
  const home = page.getByRole('main', { name: 'Home' });
  const front = home.locator('.o6-name');
  for (let i = 0; i < 8 && (await front.textContent())?.trim() !== name; i++) await home.getByRole('button', { name: 'Turn right' }).click();
  await expect(front).toHaveText(name);
  await home.getByRole('button', { name: `Open ${name}` }).click();
}

export function appWindow(page: Page, id: 'terminal' | 'editor' | 'agent' | 'settings') {
  return page.locator(`.app-window[data-app="${id}"]`);
}

/** Assert nothing overflows the viewport horizontally (a common mobile layout bug). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return document.documentElement.scrollWidth > w + 1 || document.body.scrollWidth > w + 1;
  });
  expect(overflow, 'page should not scroll horizontally').toBe(false);
}
