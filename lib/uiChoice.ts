/** Which look opens from the first page: Orbit (the full one), Simple (the light one, /lite) or Open Studio (/open). */
export type UiChoice = 'orbit' | 'simple' | 'open';
export const UI_COOKIE = 'orbit-ui';
const HOME: Record<UiChoice, string> = { orbit: '/orbit', simple: '/lite', open: '/open' };
export const uiHome = (ui: UiChoice) => HOME[ui];
export const uiChoice = (v: string | undefined): UiChoice | null => (v === 'orbit' || v === 'simple' || v === 'open' ? v : null);

/** The look the sign-in page starts on: the one the link asked for, else the last one picked, else Orbit. */
export function uiForLogin(next: string, remembered: string | undefined): UiChoice {
  if (next === '/lite' || next.startsWith('/lite/')) return 'simple';
  if (next === '/orbit' || next.startsWith('/orbit/')) return 'orbit';
  if (next === '/open' || next.startsWith('/open/')) return 'open';
  return uiChoice(remembered) ?? 'orbit';
}

/**
 * Where signing in goes. Picking a look on the sign-in page opens that one, unless the sign-in was
 * on the way to some other page of the site (a desktop, the code page): then that page.
 */
export function afterLogin(next: string, ui: string | undefined | null): string {
  const picked = uiChoice(ui ?? undefined);
  const safe = /^\/[a-z0-9/_-]*$/i.test(next) && !next.startsWith('//') ? next : '/';
  if (!picked) return safe;
  const home = ['/', '/orbit', '/orbit/', '/lite', '/lite/', '/open', '/open/'].includes(safe);
  return home ? uiHome(picked) : safe;
}
