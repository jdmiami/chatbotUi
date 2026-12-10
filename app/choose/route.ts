import { currentUser } from '@/lib/auth';
import { UI_COOKIE, uiChoice, uiHome } from '@/lib/uiChoice';

export const dynamic = 'force-dynamic';

/**
 * The first page's choice: ?ui=orbit, ?ui=simple or ?ui=open remembers it (a year, this browser) and opens it;
 * ?ui=ask forgets it and shows the choice again.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!(await currentUser())) return Response.redirect(new URL('/login', url), 303);
  const ui = uiChoice(url.searchParams.get('ui') ?? undefined);
  const headers = new Headers({ 'cache-control': 'private, no-store' });
  if (ui) {
    headers.append('set-cookie', `${UI_COOKIE}=${ui}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`);
    headers.set('location', new URL(uiHome(ui), url).toString());
  } else {
    headers.append('set-cookie', `${UI_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure; HttpOnly`);
    headers.set('location', new URL('/', url).toString());
  }
  return new Response(null, { status: 303, headers });
}
