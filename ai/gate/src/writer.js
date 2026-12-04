// The prompt writer machine: its own small GPU on GPU.ai running an uncensored ("heretic") chat model
// with llama.cpp's server (ai/writer/writer.sh). It does one job: write the Lab's prompts in your style,
// fast, for the AI machine. This is its front door on :8080.
//
//   GET  /_orbit/idle           how long since the last request (the site's watchdog reads it, no sign-in)
//   GET  /_orbit/writer         { ready, loading, model } (signed)
//   POST /_orbit/writer/chat    { system, user, temperature?, maxTokens?, json? } -> { text } (signed)
//
// Signed: a token made with the shared secret (audience orbit-writer), which only the AI machine and the
// site hold. Its address is a tunnel it opens itself, published in R2 (state/writer-machine.json) like the
// AI machine's. It turns itself off (asks the site to end it) after WRITER_IDLE_MINUTES without a request,
// or when the model never comes up; GPU.ai ends it after a few hours whatever happens.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { verifyJwt } from './jwt.js';

export const WRITER_AUDIENCE = 'orbit-writer';
/** What the writer answers with when asked for JSON: {"prompts": ["...", ...]} and nothing else. */
export const PROMPTS_SCHEMA = { type: 'object', properties: { prompts: { type: 'array', items: { type: 'string' } } }, required: ['prompts'] };
const MAX_BODY = 512 * 1024;

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Too big'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** The answer without a model's thinking, if it wrote any. */
export const stripThinking = (s) => String(s ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*<\/think>/i, '').trim();

/**
 *   llama          the llama.cpp server's address (http://127.0.0.1:8081)
 *   secret         GATEWAY_SECRET
 *   model          its name, for the status
 *   idleMinutes    off after this long without a request once the model is in (10)
 *   loadMinutes    off when the model is still not in after this long (a download that never finishes: 40)
 *   onIdle         async () => void: ask the site to end this machine
 */
export function createWriter({ llama, secret, model = '', idleMinutes = 10, loadMinutes = 40, onIdle = async () => {}, fetchImpl = fetch, now = Date.now, log = console }) {
  const base = String(llama).replace(/\/$/, '');
  const startedAt = now();
  let ready = false;
  let readyAt = null;
  let lastRequest = null;
  let inFlight = 0;
  let asked = 0; // when it last asked to be turned off

  async function health() {
    if (ready) return true;
    try {
      const res = await fetchImpl(`${base}/health`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        ready = true;
        readyAt = now();
        log.log?.(`[writer] the model is in (${Math.round((readyAt - startedAt) / 1000)} s after start)`);
      }
    } catch {
      /* still starting */
    }
    return ready;
  }

  const lastActivity = () => Math.max(startedAt, readyAt ?? 0, lastRequest ?? 0);
  const idleState = () => ({ idleMinutes: inFlight ? 0 : Math.floor((now() - lastActivity()) / 60_000), heldUntil: null });

  /** Time to turn off: idle with the model in, or the model never came. */
  function due() {
    if (inFlight) return null;
    if (ready && now() - lastActivity() >= idleMinutes * 60_000) return `${idleMinutes} minutes without a prompt to write`;
    if (!ready && now() - startedAt >= loadMinutes * 60_000) return `the model was still not in after ${loadMinutes} minutes`;
    return null;
  }

  async function check() {
    await health();
    const why = due();
    // Asked once; again a minute later if it is still on (the site may not have answered).
    if (!why || now() - asked < 60_000) return false;
    asked = now();
    log.log?.(`[writer] turning off: ${why}`);
    await onIdle().catch((err) => log.warn?.(`[writer] could not ask to be turned off: ${err.message}`));
    return true;
  }

  function authorized(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return false;
    try {
      verifyJwt(m[1], secret, { audience: WRITER_AUDIENCE, maxAgeSec: 600 });
      return true;
    } catch {
      return false;
    }
  }

  async function chat({ system, user, temperature = 0.9, maxTokens = 2048, json = false }) {
    const res = await fetchImpl(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: String(system || '') },
          { role: 'user', content: String(user || '') },
        ],
        temperature: Math.max(0, Math.min(2, Number(temperature) || 0.9)),
        max_tokens: Math.max(64, Math.min(4096, Number(maxTokens) || 2048)),
        // No thinking first: straight to the prompts.
        chat_template_kwargs: { enable_thinking: false },
        ...(json ? { response_format: { type: 'json_schema', json_schema: { name: 'prompts', schema: PROMPTS_SCHEMA } } } : {}),
      }),
      signal: AbortSignal.timeout(180_000),
    });
    if (!res.ok) throw Object.assign(new Error(`the model answered ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`), { status: 502 });
    const j = await res.json();
    const text = j?.choices?.[0]?.message?.content;
    if (typeof text !== 'string') throw Object.assign(new Error('the model gave no answer'), { status: 502 });
    return stripThinking(text);
  }

  async function handle(req, res) {
    const path = new URL(req.url, 'http://x').pathname;
    try {
      if (path === '/_orbit/idle' && req.method === 'GET') return send(res, 200, idleState());
      if (path === '/_orbit/health' && req.method === 'GET') return send(res, 200, { ok: true });
      if (!path.startsWith('/_orbit/writer')) return send(res, 404, { error: 'Not found' });
      if (!authorized(req)) return send(res, 401, { error: 'Unauthorized' });
      if (path === '/_orbit/writer' && req.method === 'GET') {
        return send(res, 200, { ready: await health(), loading: !ready, model, upMinutes: Math.floor((now() - startedAt) / 60_000) });
      }
      if (path === '/_orbit/writer/chat' && req.method === 'POST') {
        lastRequest = now();
        if (!(await health())) return send(res, 503, { error: 'The writer is still loading its model.' });
        let body;
        try {
          body = JSON.parse((await readBody(req)) || '{}');
        } catch (err) {
          return send(res, err.status || 400, { error: err.status ? err.message : 'Bad JSON' });
        }
        inFlight++;
        try {
          const text = await chat(body);
          return send(res, 200, { text, model });
        } finally {
          inFlight--;
          lastRequest = now();
        }
      }
      return send(res, 404, { error: 'Not found' });
    } catch (err) {
      return send(res, err.status || 500, { error: err.message });
    }
  }

  return { handle, check, health, idleState, chat, due };
}

// The machine itself (ai/writer/writer.sh starts it).
async function main() {
  const env = process.env;
  if (!env.GATEWAY_SECRET || env.GATEWAY_SECRET.length < 32) {
    console.error('GATEWAY_SECRET (32+ characters) is required');
    process.exit(1);
  }
  const { createAnnounce, askSiteToTurnOff } = await import('./announce.js');
  const { createR2, r2FromEnv } = await import('./r2.js');
  const conf = r2FromEnv(env);
  const r2 = conf ? createR2(conf) : null;
  const name = env.MACHINE_NAME || 'orbit-ai-writer';
  if (!r2) console.warn('[writer] no R2 keys: the AI machine will not find this writer');
  const announce = env.MACHINE_URL_FILE ? createAnnounce({ file: env.MACHINE_URL_FILE, name, r2, key: 'state/writer-machine.json', log: console }) : null;
  announce?.start();
  const writer = createWriter({
    llama: env.LLAMA_URL || 'http://127.0.0.1:8081',
    secret: env.GATEWAY_SECRET,
    model: env.WRITER_MODEL_NAME || env.WRITER_MODEL || '',
    idleMinutes: Math.max(3, Math.min(60, Number(env.WRITER_IDLE_MINUTES) || 10)),
    onIdle: () => askSiteToTurnOff({ siteUrl: env.SITE_URL, secret: env.GATEWAY_SECRET, name, sub: 'writer-machine', log: console }),
    log: console,
  });
  const t = setInterval(() => void writer.check(), 30_000);
  t.unref?.();
  const port = Number(env.PORT) || 8080;
  http.createServer((req, res) => void writer.handle(req, res)).listen(port, () => console.log(`[writer] listening on :${port}`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) void main();
