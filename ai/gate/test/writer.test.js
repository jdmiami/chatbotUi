// The prompt writer machine (writer.js) and the AI machine's link to it (writerlink.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WRITER_AUDIENCE, createWriter, stripThinking } from '../src/writer.js';
import { WRITER_KEY, createWriterLink } from '../src/writerlink.js';
import { signJwt, verifyJwt } from '../src/jwt.js';

const SECRET = 'x'.repeat(40);
const quiet = { log() {}, warn() {} };

/** A llama.cpp server that is loading until `ready`, and answers chats. */
function fakeLlama() {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith('/health')) return new Response('{}', { status: f.ready ? 200 : 503 });
    return Response.json({ choices: [{ message: { content: '<think>hmm</think>{"prompts":["a","b"]}' } }] });
  };
  f.ready = false;
  f.calls = calls;
  return f;
}

async function serve(writer) {
  const server = http.createServer((req, res) => void writer.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

test('the writer machine: signed only, says when its model is in, writes JSON straight away', async () => {
  const llama = fakeLlama();
  const w = createWriter({ llama: 'http://llama', secret: SECRET, model: 'heretic', fetchImpl: llama, log: quiet });
  const s = await serve(w);
  const auth = { authorization: `Bearer ${signJwt({ sub: 'ai-machine', aud: WRITER_AUDIENCE }, SECRET, { expiresIn: 60 })}` };
  try {
    assert.equal((await fetch(`${s.base}/_orbit/writer`)).status, 401, 'no token');
    const wrong = { authorization: `Bearer ${signJwt({ sub: 'x', aud: 'site-island' }, SECRET, { expiresIn: 60 })}` };
    assert.equal((await fetch(`${s.base}/_orbit/writer`, { headers: wrong })).status, 401, 'another audience');
    assert.deepEqual((await (await fetch(`${s.base}/_orbit/idle`)).json()), { idleMinutes: 0, heldUntil: null }, 'idle needs no sign-in');

    let st = await (await fetch(`${s.base}/_orbit/writer`, { headers: auth })).json();
    assert.equal(st.ready, false);
    const early = await fetch(`${s.base}/_orbit/writer/chat`, { method: 'POST', headers: auth, body: '{}' });
    assert.equal(early.status, 503, 'still loading');

    llama.ready = true;
    st = await (await fetch(`${s.base}/_orbit/writer`, { headers: auth })).json();
    assert.equal(st.ready, true);
    assert.equal(st.model, 'heretic');
    const res = await fetch(`${s.base}/_orbit/writer/chat`, { method: 'POST', headers: auth, body: JSON.stringify({ system: 'S', user: 'U', temperature: 1, json: true }) });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).text, '{"prompts":["a","b"]}', 'without the thinking');
    const sent = llama.calls.find((c) => c.url.endsWith('/v1/chat/completions')).body;
    assert.deepEqual(sent.messages, [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }]);
    assert.deepEqual(sent.chat_template_kwargs, { enable_thinking: false });
    assert.equal(sent.response_format.type, 'json_schema');
  } finally {
    s.close();
  }
});

test('the writer machine turns itself off when idle, or when its model never comes', async () => {
  let t = 0;
  const llama = fakeLlama();
  let offs = 0;
  const w = createWriter({ llama: 'http://llama', secret: SECRET, idleMinutes: 10, loadMinutes: 40, fetchImpl: llama, now: () => t, onIdle: async () => void offs++, log: quiet });
  llama.ready = true;
  await w.check();
  t = 9 * 60_000;
  assert.equal(await w.check(), false, 'not yet');
  t = 10 * 60_000;
  assert.equal(await w.check(), true, '10 minutes without a prompt to write');
  assert.equal(offs, 1);
  assert.equal(await w.check(), false, 'asked once a minute at most');

  let t2 = 0;
  const loading = fakeLlama();
  const w2 = createWriter({ llama: 'http://llama', secret: SECRET, fetchImpl: loading, now: () => t2, log: quiet, onIdle: async () => void offs++ });
  t2 = 39 * 60_000;
  assert.equal(await w2.check(), false, 'a big download takes a while');
  t2 = 40 * 60_000;
  assert.equal(await w2.check(), true, 'never came: off');
  assert.equal(stripThinking('a</think> {"x":1}'), '{"x":1}');
});

test('the link: finds the writer in R2, writes with it, and asks the site to turn it on at most every few minutes', async () => {
  let t = 1_000_000;
  const notes = new Map();
  const r2 = { getJson: async (k) => notes.get(k) ?? null };
  const seen = [];
  const fetchImpl = async (url, init = {}) => {
    seen.push({ url, init });
    const tok = String(init.headers?.authorization || '').replace('Bearer ', '');
    if (url === 'https://site.example/api/ai/writer') {
      assert.equal(verifyJwt(tok, SECRET, { audience: 'site-island' }).sub, 'ai-machine');
      return Response.json({ started: true, gpu: 'RTX 3090', pricePerHour: 0.2 });
    }
    assert.equal(verifyJwt(tok, SECRET, { audience: WRITER_AUDIENCE }).sub, 'ai-machine');
    if (url.endsWith('/_orbit/writer')) return Response.json({ ready: true, model: 'heretic' });
    if (url.endsWith('/_orbit/writer/chat')) return Response.json({ text: `{"prompts":["${JSON.parse(init.body).user}"]}` });
    return new Response('', { status: 404 });
  };
  const link = createWriterLink({ r2, siteUrl: 'https://site.example/', secret: SECRET, fetchImpl, now: () => t, log: quiet });

  assert.equal(await link.ready(), false, 'no note: off');
  assert.equal(link.status().state, 'off');
  assert.equal(await link.wake(), true);
  assert.equal(await link.wake(), false, 'not again so soon');
  assert.equal(seen.filter((s) => s.url.endsWith('/api/ai/writer')).length, 1);
  assert.equal(link.status().state, 'starting');

  // A stale note, or another machine's, is not used.
  notes.set(WRITER_KEY, { name: 'orbit-ai-writer', url: 'https://abc-def.trycloudflare.com', at: new Date(t - 10 * 60_000).toISOString() });
  t += 30_000;
  assert.equal(await link.address(), null, 'stale');
  notes.set(WRITER_KEY, { name: 'someone-else', url: 'https://abc-def.trycloudflare.com', at: new Date(t).toISOString() });
  t += 30_000;
  assert.equal(await link.address(), null, 'another machine');

  notes.set(WRITER_KEY, { name: 'orbit-ai-writer', url: 'https://abc-def.trycloudflare.com', at: new Date(t).toISOString() });
  t += 30_000;
  assert.equal(await link.ready(), true);
  assert.deepEqual(link.status(), { state: 'ready', model: 'heretic', gpu: 'RTX 3090', pricePerHour: 0.2 });
  assert.equal(await link.chat({ system: 's', user: 'hello', json: true }), '{"prompts":["hello"]}');
  assert.equal(JSON.parse(seen.at(-1).init.body).json, true);
});
