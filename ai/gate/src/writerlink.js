// The AI machine's link to the prompt writer machine (writer.js): finds its address in R2, says whether
// its model is in, has it write, and asks the site to turn it on when the Lab is running low on prompts.
import { signJwt } from './jwt.js';
import { WRITER_AUDIENCE } from './writer.js';

export const WRITER_KEY = 'state/writer-machine.json';
/** The note is stale after this: the writer machine is gone (it refreshes it every minute). */
const STALE_MS = 3 * 60_000;
const TUNNEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;

/**
 *   r2          reads the writer's note (state/writer-machine.json)
 *   siteUrl     asks the site to turn the writer on (POST /api/ai/writer)
 *   secret      GATEWAY_SECRET (signs both)
 *   name        the writer machine's name (orbit-ai-writer): a note from another machine is not used
 *   wakeEveryMs one ask to the site at most this often (it takes minutes to come up)
 */
export function createWriterLink({ r2, siteUrl, secret, name = 'orbit-ai-writer', fetchImpl = fetch, now = Date.now, wakeEveryMs = 8 * 60_000, log = console }) {
  const site = String(siteUrl || '').replace(/\/$/, '');
  let note = { url: null, at: 0 };
  let seen = { ready: false, model: '', at: 0 };
  let askedAt = 0;
  let lastWhy = null;
  let machine = null; // { gpu, pricePerHour } of the last start the site reported
  const token = () => signJwt({ sub: 'ai-machine', aud: WRITER_AUDIENCE }, secret, { expiresIn: 300 });

  /** The writer's address, from R2 (read again at most every 20 seconds), or null. */
  async function address() {
    if (now() - note.at < 20_000) return note.url;
    let url = null;
    try {
      const n = r2 ? await r2.getJson(WRITER_KEY) : null;
      const fresh = n && now() - Date.parse(String(n.at)) < STALE_MS;
      if (fresh && n.name === name && TUNNEL.test(String(n.url))) url = n.url;
    } catch {
      /* no note: off */
    }
    note = { url, at: now() };
    return url;
  }

  /** Is the writer up with its model in? (asked again at most every 15 seconds) */
  async function ready() {
    if (now() - seen.at < 15_000) return seen.ready;
    const url = await address();
    let next = { ready: false, model: seen.model, at: now() };
    if (url) {
      try {
        const res = await fetchImpl(`${url}/_orbit/writer`, { headers: { authorization: `Bearer ${token()}` }, signal: AbortSignal.timeout(8000) });
        const j = res.ok ? await res.json() : null;
        next = { ready: Boolean(j?.ready), model: String(j?.model || seen.model || ''), at: now() };
      } catch {
        /* not answering yet */
      }
    }
    seen = next;
    return seen.ready;
  }

  async function chat({ system, user, temperature = 0.9, json = false }) {
    const url = await address();
    if (!url) throw new Error('The prompt writer is off.');
    const res = await fetchImpl(`${url}/_orbit/writer/chat`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ system, user, temperature, json }),
      signal: AbortSignal.timeout(200_000),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok) {
      // Gone or still loading: looked at again on the next round.
      seen = { ...seen, ready: false, at: 0 };
      throw new Error(`The prompt writer: ${j?.error || res.status}`);
    }
    if (typeof j?.text !== 'string') throw new Error('The prompt writer gave no answer.');
    return j.text;
  }

  /**
   * Ask the site to turn the writer on (once every few minutes at most; `force`: you asked, once a
   * minute at most). True when asked now.
   */
  async function wake({ force = false } = {}) {
    if (!site || now() - askedAt < (force ? 60_000 : wakeEveryMs)) return false;
    askedAt = now();
    try {
      const t = signJwt({ sub: 'ai-machine', aud: 'site-island' }, secret, { expiresIn: 120 });
      const res = await fetchImpl(`${site}/api/ai/writer`, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(60_000) });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.error || `the site answered ${res.status}`);
      lastWhy = null;
      if (j?.gpu || j?.pricePerHour) machine = { gpu: j.gpu ? String(j.gpu) : null, pricePerHour: Number(j.pricePerHour) || null };
      if (j?.started) log.log?.(`[lab] the prompt writer is starting (${j.gpu || 'GPU'}${j.pricePerHour ? `, $${j.pricePerHour}/h` : ''})`);
      return true;
    } catch (err) {
      lastWhy = err.message;
      log.warn?.(`[lab] could not turn the prompt writer on: ${err.message}`);
      return false;
    }
  }

  /** For the Lab's screen: off, starting (asked, or up and loading its model) or ready. */
  function status() {
    const state = seen.ready ? 'ready' : note.url || (askedAt && now() - askedAt < 20 * 60_000) ? 'starting' : 'off';
    return {
      state,
      model: seen.model || null,
      ...(lastWhy && state !== 'ready' ? { error: lastWhy } : {}),
      // When it was asked to start (it takes a few minutes to come up).
      ...(state === 'starting' && askedAt ? { askedAt: new Date(askedAt).toISOString() } : {}),
      // The GPU it runs on and what it costs an hour, while it is on or starting.
      ...(state !== 'off' && machine ? machine : {}),
    };
  }

  return { address, ready, chat, wake, status };
}
