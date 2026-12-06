import { currentUser } from '@/lib/auth';
import { liteMakePage } from '@/lib/liteMake';
import { CENTER_CSS, CENTER_JS } from '@/lib/simpleCenter';
import { STYLE_CSS, STYLE_JS } from '@/lib/simpleStyle';

export const dynamic = 'force-dynamic';

const PAGE = liteMakePage({ css: CENTER_CSS + STYLE_CSS, js: CENTER_JS + STYLE_JS });

/**
 * Simple, the light alternative to Orbit: plain HTML in one response (lib/liteMake.ts with the Lab,
 * AI Center and Gallery tabs of lib/simpleCenter.ts, and the Style tab of lib/simpleStyle.ts). Signed in only (it can turn on paid machines):
 * otherwise to the sign-in page, which comes back here.
 */
export async function GET(request: Request) {
  if (!(await currentUser())) return Response.redirect(new URL('/login?next=/lite', request.url), 303);
  return new Response(PAGE, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    },
  });
}
