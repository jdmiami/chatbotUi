import { islandUser } from '@/lib/status';
import { startWriter } from '@/lib/gpuaiMachine';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * The AI machine asking for the Lab's prompt writer (ai/gate/src/writerlink.js): its line of prompts is
 * running low. Signed with the shared secret as the AI machine (audience site-island). Starts the writer
 * on the cheapest free GPU it fits on, unless it is already on; it turns itself off when idle.
 */
export async function POST(request: Request) {
  if ((await islandUser(request)) !== 'ai-machine') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!process.env.GPUAI_API_KEY) return Response.json({ error: 'The prompt writer runs on GPU.ai: add GPUAI_API_KEY in Vercel.' }, { status: 400 });
  if (process.env.WRITER === 'off') return Response.json({ error: 'The prompt writer is turned off (WRITER=off).' }, { status: 409 });
  try {
    return Response.json(await startWriter(), { headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
