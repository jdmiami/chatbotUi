/** Which look opens from the first page: Orbit (the full one) or Simple (the light one, /lite). */
export type UiChoice = 'orbit' | 'simple';
export const UI_COOKIE = 'orbit-ui';
export const uiHome = (ui: UiChoice) => (ui === 'simple' ? '/lite' : '/orbit');
export const uiChoice = (v: string | undefined): UiChoice | null => (v === 'orbit' || v === 'simple' ? v : null);

/** The look the sign-in page starts on: the one the link asked for, else the last one picked, else Orbit. */
export function uiForLogin(next: string, remembered: string | undefined): UiChoice {
  if (next === '/lite' || next.startsWith('/lite/')) return 'simple';
  if (next === '/orbit' || next.startsWith('/orbit/')) return 'orbit';
  return uiChoice(remembered) ?? 'orbit';
}

/**
 * Where signing in goes. Picking Orbit or Simple on the sign-in page opens that one, unless the sign-in
 * was on the way to some other page of the site (a desktop, the code page): then that page.
 */
export function afterLogin(next: string, ui: string | undefined | null): string {
  const picked = uiChoice(ui ?? undefined);
  const safe = /^\/[a-z0-9/_-]*$/i.test(next) && !next.startsWith('//') ? next : '/';
  if (!picked) return safe;
  const home = ['/', '/orbit', '/orbit/', '/lite', '/lite/'].includes(safe);
  return home ? uiHome(picked) : safe;
}
