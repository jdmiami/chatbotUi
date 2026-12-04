import { islandUser } from '@/lib/status';
import { findMachine, stopWriter, terminateMachine } from '@/lib/gpuaiMachine';

export const dynamic = 'force-dynamic';

/**
 * The AI machine on GPU.ai asking to be turned off (ai/gate/src/announce.js): its auto-off rule
 * fired and it holds no key of its own. Signed with the shared secret (audience site-island, subject
 * ai-machine). Only ever terminates the machine named like the AI machine; nothing else.
 */
export async function POST(request: Request) {
  const who = await islandUser(request);
  // The AI machine signs as ai-machine, the drawing machine as canvas-machine, the prompt writer as
  // writer-machine: each turns off only itself.
  if (who !== 'ai-machine' && who !== 'canvas-machine' && who !== 'writer-machine') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  // Any machine on GPU.ai can ask, whichever provider is the default: a key for GPU.ai is what matters.
  if (!process.env.GPUAI_API_KEY) return Response.json({ error: 'The AI machine is not on GPU.ai' }, { status: 400 });
  try {
    const m = await findMachine(who === 'canvas-machine' ? 'canvas' : who === 'writer-machine' ? 'writer' : 'ai');
    if (m) await terminateMachine(m.id);
    // The AI machine going off takes its prompt writer with it.
    if (who === 'ai-machine') await stopWriter().catch(() => false);
    return Response.json({ ok: true, terminated: Boolean(m) }, { headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
