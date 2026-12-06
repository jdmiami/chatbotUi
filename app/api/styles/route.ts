import crypto from 'node:crypto';
import { currentUser } from '@/lib/auth';
import { sameOrigin } from '@/lib/request';
import { attempts, callProvider, orbAiConfigured, retryable } from '@/lib/orbAi';
import { createR2, r2Config } from '@/lib/r2';
import { LOOK_FROM_PHOTO_ASK, STYLE_PRESETS, cleanSaved, type SavedStyle } from '@/lib/styleChanger';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const noStore = { 'cache-control': 'no-store' };
const keyOf = (user: string) => `styles/${crypto.createHash('sha256').update(user).digest('hex').slice(0, 32)}.json`;

async function readSaved(user: string): Promise<{ configured: boolean; saved: SavedStyle[] }> {
  const conf = r2Config();
  if (!conf) return { configured: false, saved: [] };
  const raw = await createR2(conf).get(keyOf(user));
  if (!raw) return { configured: true, saved: [] };
  try {
    return { configured: true, saved: cleanSaved(JSON.parse(raw.toString('utf8'))) };
  } catch {
    return { configured: true, saved: [] };
  }
}

/** The Style Changer's looks: { presets, saved, configured } (saved: the ones you kept, newest first). */
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { configured, saved } = await readSaved(user);
    return Response.json({ presets: STYLE_PRESETS, saved, configured }, { headers: noStore });
  } catch {
    return Response.json({ presets: STYLE_PRESETS, saved: [], configured: true, error: 'Could not reach your saved styles. Try again in a moment.' }, { headers: noStore });
  }
}

/**
 * { action: 'save', saved: [...] }: keep your looks (the whole list; up to 40).
 * { action: 'look', image: data URL }: the look of a photo, in words (a vision model), to restyle a video with.
 */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!input) return Response.json({ error: 'Send JSON.' }, { status: 400 });

  if (input.action === 'save') {
    const conf = r2Config();
    if (!conf) return Response.json({ error: 'Saving styles needs cloud storage, which is not set up yet.' }, { status: 501 });
    const saved = cleanSaved(input.saved);
    try {
      await createR2(conf).put(keyOf(user), JSON.stringify(saved), 'application/json');
    } catch {
      return Response.json({ error: 'Could not save your styles. Try again in a moment.' }, { status: 502 });
    }
    return Response.json({ saved }, { headers: noStore });
  }

  if (input.action === 'look') {
    const image = String(input.image ?? '');
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(image) || image.length > 6_000_000) return Response.json({ error: 'Send the photo as a picture (JPEG, PNG or WebP, under 4 MB).' }, { status: 400 });
    if (!orbAiConfigured()) return Response.json({ error: 'Reading a photo’s look needs cloud AI, which is not set up yet.' }, { status: 501 });
    const body = {
      messages: [{ role: 'user', content: [{ type: 'text', text: LOOK_FROM_PHOTO_ASK }, { type: 'image_url', image_url: { url: image } }] }],
      max_tokens: 200,
      temperature: 0.3,
      chat_template_kwargs: { enable_thinking: false, thinking: false },
    };
    const deadline = Date.now() + 50_000;
    for (const attempt of attempts('vision')) {
      if (Date.now() > deadline - 5_000) break;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), deadline - Date.now());
      try {
        let res = await callProvider(attempt, body, ctrl.signal);
        if (res.status === 400 && attempt.provider.noThinking) {
          await res.body?.cancel();
          const { chat_template_kwargs: _drop, ...plain } = body;
          res = await callProvider(attempt, plain, ctrl.signal);
        }
        if (res.ok) {
          const j = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null;
          const look = String(j?.choices?.[0]?.message?.content ?? '')
            .replace(/<think>[\s\S]*?<\/think>/g, '')
            .replace(/^["'\s]+|["'\s]+$/g, '')
            .replace(/\s+/g, ' ')
            .slice(0, 600);
          if (look) return Response.json({ look }, { headers: noStore });
          continue;
        }
        await res.body?.cancel();
        if (!retryable(res.status) && res.status !== 401 && res.status !== 402 && res.status !== 403) break;
      } catch {
        /* the next model */
      } finally {
        clearTimeout(timer);
      }
    }
    return Response.json({ error: 'Could not read that photo’s look right now. Try again, or describe the look in words.' }, { status: 502 });
  }

  return Response.json({ error: 'action must be save or look' }, { status: 400 });
}
