/**
 * Simple (/lite): the light alternative to Orbit, chosen on the first page. One plain HTML page with
 * its own small styles and script, no React, no orb; it loads in one response and works on an iPhone
 * over a slow line. Four tabs: Make, a five-step walkthrough (What, Maker, Describe it, Extras, Make
 * it) with "Do it for me" on every step; Lab, AI Center (chat and Eros) and Gallery (lib/simpleCenter.ts).
 *
 * It talks to what Orbit uses: /api/ai (the machine's state, Turn on with every GPU to pick from,
 * Turn off), /api/ai/gpus, /api/ai/token (the AI machine's address and a token for it) and
 * /api/orb/ai with task "free" (the NVIDIA writer whose one rule keeps everyone in it an adult;
 * the page also tells it: fictional adults only, never a real or famous person).
 *
 * The script below is written without backticks or "${" so it sits inside this file's strings as is.
 */

export const LITE_CSS = String.raw`
:root{--bg:#0d0c0b;--ink:#f2efe9;--ink2:#b9b3a8;--ink3:#857f75;--line:#2a2724;--card:#161412;--accent:#8b9cff;--warn:#ffb35c;--bad:#ff7a6b;--serif:"New York","Iowan Old Style",Georgia,"Times New Roman",serif;--ui:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;background:var(--bg)}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 var(--ui);min-height:100dvh;padding:env(safe-area-inset-top) 0 0;overscroll-behavior-y:none}
button,input,textarea,select{font:inherit;color:inherit}
button{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.wrap{max-width:640px;margin:0 auto;padding:12px 16px calc(112px + env(safe-area-inset-bottom))}
.bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 0 12px;border-bottom:1px solid var(--line)}
.bar .st{flex:1 1 12em;min-width:0;color:var(--ink2);font-size:14px}
.bar .st b{color:var(--ink);font-weight:600}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ink3);margin-right:6px;vertical-align:1px}
.dot.on{background:#5fd38d}.dot.wait{background:var(--warn)}
h1{font:400 34px/1.05 var(--serif);letter-spacing:-.01em;margin:18px 0 4px}
.kick{font:600 12px/1.2 var(--ui);letter-spacing:.14em;text-transform:uppercase;color:var(--ink3);margin:18px 0 0}
.dek{color:var(--ink2);margin:6px 0 14px}
.dots{display:flex;gap:6px;margin:14px 0 0;overflow-x:auto;scrollbar-width:none}
.dots button{flex:0 0 auto;border:0;background:transparent;color:var(--ink3);font:600 12px/1 var(--ui);letter-spacing:.12em;padding:9px 11px;border-radius:999px}
.dots button[aria-current=step]{background:#1c1d33;color:var(--ink)}
.choices{display:flex;flex-direction:column;gap:10px}
.ch{display:flex;align-items:baseline;justify-content:space-between;gap:10px;width:100%;text-align:left;border:1px solid var(--line);background:var(--card);border-radius:16px;padding:16px;min-height:56px}
.ch .n{font:400 22px/1.15 var(--serif)}
.ch .s{color:var(--ink3);font-size:13px;white-space:nowrap}
.ch[aria-pressed=true]{border-color:var(--accent);background:#171a2e}
.row{display:flex;flex-wrap:wrap;gap:8px}
.chip{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:11px 16px;min-height:44px}
.chip[aria-pressed=true]{border-color:var(--accent);background:#171a2e}
textarea,input[type=text]{width:100%;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:14px;font-size:16px;line-height:1.45;outline:none}
textarea:focus,input[type=text]:focus{border-color:var(--accent)}
textarea{min-height:150px;resize:vertical}
.sel{width:100%;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:12px 14px;font-size:16px;min-height:48px;margin:0 0 12px;-webkit-appearance:none;appearance:none}
label.f{display:block;color:var(--ink2);font-size:14px;margin:14px 0 6px}
.btn{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:12px 18px;min-height:46px;font-weight:600}
.btn.p{background:var(--ink);color:#111;border-color:var(--ink)}
.btn.a{background:#1c1d33;border-color:#2e3159;color:var(--ink)}
.btn.s{padding:8px 14px;min-height:38px;font-size:14px}
.btn:disabled{opacity:.5;cursor:default}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}
.note{color:var(--ink2);font-size:14px;margin:10px 0 0}
.note.bad{color:var(--bad)}
.for{margin:10px 0 0;padding:10px 12px;border:1px solid var(--accent);background:#171a2e;border-radius:12px;font-size:14px;line-height:1.4}
.nav{position:fixed;left:0;right:0;bottom:0;background:linear-gradient(transparent,var(--bg) 26%);padding:22px 16px calc(12px + env(safe-area-inset-bottom))}
.nav .in{max-width:640px;margin:0 auto;display:flex;gap:10px;align-items:center}
.nav .grow{flex:1}
.nav .next{font:italic 400 21px/1 var(--serif);padding:14px 22px;min-height:52px}
.nav .back{font:italic 400 19px/1 var(--serif)}
.sheet{position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center;z-index:5}
.sheet .in{background:#141210;border-top:1px solid var(--line);border-radius:22px 22px 0 0;width:100%;max-width:640px;max-height:86dvh;overflow:auto;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
.sheet h2{font:400 26px/1.1 var(--serif);margin:4px 0 10px}
.gpu{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;border:1px solid var(--line);background:var(--card);border-radius:14px;padding:12px 14px;margin:0 0 8px}
.gpu[aria-pressed=true]{border-color:var(--accent);background:#171a2e}
.gpu small{display:block;color:var(--ink3)}
.story{border-top:1px solid var(--line);margin:16px 0 0;padding:12px 0 0}
.story h3{font:400 24px/1.15 var(--serif);margin:0 0 6px}
.scene{border:1px solid var(--line);background:var(--card);border-radius:14px;padding:12px 14px;margin:10px 0 0}
.scene p{margin:0 0 6px}
.scene .pr{color:var(--ink3);font-size:13px}
.prog{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin:10px 0 0}
.prog span{display:block;height:100%;background:linear-gradient(90deg,#8b5cff,#22c1e6);width:0}
.out img,.out video{display:block;width:100%;border-radius:16px;margin:12px 0 0;background:#000}
.sum{margin:0;padding:0;list-style:none}
.sum li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.sum li span:first-child{color:var(--ink3)}
.sum li span:last-child{text-align:right;min-width:0;overflow-wrap:anywhere}
a{color:var(--accent)}
a.btn{color:var(--ink);text-decoration:none;display:inline-flex;align-items:center}
.hide{display:none!important}
.pick{cursor:pointer;display:inline-flex;align-items:center}
.thumb{position:relative;display:inline-block}.thumb img{width:96px;height:96px;object-fit:cover;border-radius:12px;display:block}
.thumb .x{position:absolute;top:-6px;right:-6px;width:28px;height:28px;border-radius:50%;border:1px solid var(--line);background:#111;font-size:18px;line-height:1;padding:0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.tile{position:relative;aspect-ratio:1;border:0;padding:0;border-radius:10px;overflow:hidden;background:var(--card)}
.tile img{width:100%;height:100%;object-fit:cover;display:block}
.tile i{position:absolute;right:4px;bottom:4px;font:600 11px/1 var(--ui);background:rgba(0,0,0,.6);padding:4px 6px;border-radius:8px;font-style:normal}
/* Home Screen and landscape: clear of the notch and the rounded corners on every side. */
.wrap{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
.nav{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
/* The keyboard is up: the step buttons step aside, the page can scroll what you type above the
   keyboard (and the bar iOS floats over it), and sheets fit in what is left of the screen. */
html.kb .nav{display:none}
html.kb textarea{min-height:min(150px,calc(var(--vvh,100dvh) - 110px));max-height:calc(var(--vvh,100dvh) - 110px)}
html.kb .wrap{padding-bottom:calc(var(--kb,0px) + 24px)}
html.kb .sheet{inset:auto 0 auto 0;top:var(--vvt,0px);height:var(--vvh,100dvh)}
html.kb .sheet .in{max-height:calc(var(--vvh,100dvh) - 12px);padding-bottom:16px}
@media (display-mode: standalone){body{padding-top:max(8px,env(safe-area-inset-top))}}
@media (prefers-reduced-motion:no-preference){.pane{animation:in .18s ease-out}@keyframes in{from{opacity:.3;transform:translateX(8px)}to{opacity:1;transform:none}}}
`;

export const LITE_JS = String.raw`
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var STEPS = ['what', 'maker', 'describe', 'extras', 'make'];
  var TITLE = { what: 'What will it be?', maker: 'Who makes it', describe: 'Describe it', extras: 'Extras', make: 'Make it' };
  var SHORT = { what: 'What', maker: 'Maker', describe: 'Describe it', extras: 'Extras', make: 'Make it' };
  var DEFAULT = { image: 'qwen', video: 'h3-beta6', vedit: 'vace', edit: 'edit', model3d: 'trellis2' };
  var NAME = { qwen: 'Qwen Uncensored', 'h3-max': 'H3 Max', 'h3-beta6': 'H3 Max beta6', vace: 'Edit a video', edit: 'Edit with words', trellis2: '3D object' };
  var NOUN = { image: 'picture', video: 'video', vedit: 'video edit', edit: 'picture edit', model3d: '3D object' };
  var KINDS = [['image', 'A picture', 'about a minute'], ['video', 'A video', 'from words, a photo, or a photo and a voice'], ['vedit', 'Work on a video', 'edit, erase, swap a person, sharpen'], ['edit', 'An edit', 'change a photo with words'], ['model3d', 'A 3D object', 'from one picture']];
  var TASKS = { replace: 'Replace something', restyle: 'Restyle it', extend: 'Make it longer', motion: 'Copy its moves onto a photo' };
  var S = { step: 0, kind: 'image', maker: '', prompt: '', size: 'portrait', seconds: 5, makers: null, status: null, grant: null, busy: '', story: null, eros: { idea: '', who: '', heat: 'steamy', scenes: 5 }, job: null, jobs: [], photos: [], end: null, video: null, audio: null, target: '', task: '', character: '', chars: null, batchN: 6, items: null, view: null, style: '', note: '', writer: '', writers: null };
  try {
    var saved = JSON.parse(localStorage.getItem('orbit.lite') || '{}');
    ['kind', 'maker', 'prompt', 'size', 'seconds'].forEach(function (k) { if (saved[k] != null) S[k] = saved[k]; });
    if (saved.eros) S.eros = saved.eros;
    if (saved.writer) S.writer = saved.writer;
  } catch (e) {}
  function save() {
    try { localStorage.setItem('orbit.lite', JSON.stringify({ kind: S.kind, maker: S.maker, prompt: S.prompt, size: S.size, seconds: S.seconds, eros: S.eros, writer: S.writer })); } catch (e) {}
  }

  // ---- the site and the machine
  function api(path, opt) {
    opt = opt || {};
    return fetch(path, { method: opt.method || 'GET', headers: { 'content-type': 'application/json' }, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (r.status === 401) { location.href = '/login?next=/lite'; throw new Error('Sign in again.'); }
        if (!r.ok) throw new Error(b.error || ('That did not work (' + r.status + ').'));
        return b;
      });
    });
  }
  function grant(force) {
    if (!force && S.grant && S.grant.exp - Date.now() > 120000) return Promise.resolve(S.grant);
    return api('/api/ai/token', { method: 'POST', body: {} }).then(function (r) {
      S.grant = r.url && r.token ? { url: r.url, token: r.token, exp: Date.now() + (r.expiresIn || 3600) * 1000 } : null;
      return S.grant;
    });
  }
  function machine(path, opt, retried) {
    opt = opt || {};
    return grant(retried).then(function (g) {
      if (!g) throw new Error('Your AI machine is not on yet.');
      return fetch(g.url + path, { method: opt.method || 'GET', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + g.token }, body: opt.body ? JSON.stringify(opt.body) : undefined }).then(function (r) {
        if (r.status === 401 && !retried) return machine(path, opt, true);
        return r.json().catch(function () { return {}; }).then(function (b) {
          if (!r.ok) throw new Error((b.error && (b.error.message || b.error)) || ('The AI machine answered ' + r.status + '.'));
          return b;
        });
      });
    }, function (err) { throw err; }).catch(function (err) {
      if (err instanceof TypeError) throw new Error('Could not reach your AI machine. It may be starting or just turned itself off.');
      throw err;
    });
  }
  var on = function () { return S.status && S.status.state === 'on'; };

  // ---- the NVIDIA writer (task "free": its one rule keeps everyone an adult)
  var ADULTS = 'Every character is a fictional adult, clearly over 18. Never a real, famous or named public person.';
  // NVIDIA's unfiltered writers, to pick from (Automatic: the site tries them in order).
  var WRITER_NAMES = {
    'nv-mistralai/mistral-nemo-12b-instruct': 'Mistral NeMo 12B \u00b7 quick, loose',
    'mistralai/mistral-large-2-instruct': 'Mistral Large 2 \u00b7 best writing, slower',
    'mistralai/mistral-7b-instruct-v0.3': 'Mistral 7B \u00b7 quickest, simplest',
    'mistralai/mistral-large-4-1t-a52b': 'Mistral Large 4 \u00b7 newest, biggest',
    'nvidia/mistral-nemo-minitron-8b-8k-instruct': 'Minitron 8B \u00b7 small, quick',
    'deepseek-ai/deepseek-v4.1-flash': 'DeepSeek V4.1 Flash \u00b7 sharp, may say no',
    'z-ai/glm-5.3-flash': 'GLM 5.3 Flash \u00b7 quick, may say no',
    'moonshotai/kimi-k2.6': 'Kimi K2.6 \u00b7 rich writing, may say no'
  };
  function loadWriters() {
    return api('/api/orb/ai').then(function (r) {
      var nv = (r.byProvider || []).filter(function (p) { return p.id === 'nvidia'; })[0];
      S.writers = nv && nv.models && Array.isArray(nv.models.free) ? nv.models.free : [];
      if (S.writer && S.writers.indexOf(S.writer) < 0) { S.writer = ''; save(); }
      draw();
    }).catch(function () { S.writers = []; });
  }
  function writerName(id) { return WRITER_NAMES[id] || id.split('/').pop(); }
  function write(system, user, maxTokens) {
    var ask = { task: 'free', messages: [{ role: 'system', content: system + ' ' + ADULTS }, { role: 'user', content: user }], max_tokens: maxTokens || 900, temperature: 0.9 };
    if (S.writer) { ask.model = S.writer; ask.prefer = 'nvidia'; }
    return api('/api/orb/ai', { method: 'POST', body: ask }).catch(function (err) {
      if (!S.writer) throw err;
      throw new Error(/turned this one down/.test(err.message) ? writerName(S.writer).split(' \u00b7')[0] + ' turned this one down. Pick another writer, or Automatic.' : writerName(S.writer).split(' \u00b7')[0] + ' did not answer (' + err.message + '). Pick another writer, or Automatic.');
    }).then(function (j) {
      var t = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      t = t.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (t.indexOf('[not possible]') >= 0) throw new Error("That idea can't be made.");
      if (!t) throw new Error('The writer sent nothing. Try again.');
      return t;
    });
  }
  var what = function () { return S.kind === 'video' ? 'video' : S.kind === 'vedit' ? 'video edit (an instruction that changes a video)' : S.kind === 'edit' ? 'picture edit (an instruction that changes a photo)' : 'picture'; };
  function promptSystem() {
    return 'You write one prompt for an AI ' + what() + ' maker. Describe who is in it (looks, hair, clothing or lack of it), what they do, the setting, light, camera and mood' +
      (S.kind === 'video' ? ', how they move and what we hear' : '') + '. One paragraph of 60 to 120 words, plain words, no title, no quotes, no lists. Reply with the prompt only.';
  }
  function doPrompt() {
    var idea = S.prompt.trim();
    return write(promptSystem(), idea ? 'Turn this into the prompt, keeping everything it says: ' + idea : 'Invent one striking, sensual idea and write its prompt.', 600).then(function (t) {
      S.prompt = t.replace(/^["']|["']$/g, '').trim();
      save();
    });
  }
  function doStory() {
    var e = S.eros;
    var n = Math.max(1, Math.min(8, Number(e.scenes) || 5));
    var heat = { romantic: 'romantic and tender, sensual but not explicit', steamy: 'steamy and seductive, sexy and suggestive', explicit: 'fully explicit, graphic sex between the adults, no holding back' }[e.heat] || 'steamy and seductive';
    var system = 'You are Eros, a writer of erotic short stories for the owner of this private tool. The heat: ' + heat + '. Write the story in exactly ' + n + ' scenes. ' +
      'Reply with JSON only, no other words: {"title":"...","characters":"one line on each character’s look, used again in every prompt","scenes":[{"story":"2 to 4 sentences of the story","prompt":"a detailed prompt for an AI ' + what() + ' maker showing this scene: who (repeat their looks), what they do, setting, light, camera' + (S.kind === 'video' ? ', motion and sound' : '') + '"}]}';
    var user = 'The idea: ' + (e.idea.trim() || 'surprise me') + (e.who.trim() ? '. Who is in it: ' + e.who.trim() : '') + '.';
    return write(system, user, Math.min(8192, 500 + n * 380)).then(function (t) {
      var a = t.indexOf('{'), b = t.lastIndexOf('}');
      var j = null;
      try { j = JSON.parse(t.slice(a, b + 1)); } catch (err) {}
      if (!j || !Array.isArray(j.scenes) || !j.scenes.length) throw new Error('The story came back in pieces. Try again.');
      S.story = { title: String(j.title || 'Untitled'), characters: String(j.characters || ''), scenes: j.scenes.map(function (s) { return { story: String(s.story || ''), prompt: String(s.prompt || '') }; }).filter(function (s) { return s.prompt; }) };
    });
  }

  // ---- the machine's state, Turn on (every GPU to pick from), Turn off
  /** Every new answer about the machine comes through here: on, its makers load; off, they go. */
  function setStatus(s) {
    var was = on();
    S.status = s;
    if (on() && (!was || !S.makers)) { loadMakers(); loadChars(); }
    if (!on()) { S.makers = null; S.grant = null; S.chars = null; }
    drawBar();
    draw();
  }
  function refresh() {
    return api('/api/ai').then(setStatus).catch(function (err) { S.status = { state: 'error', detail: err.message }; drawBar(); });
  }
  function loadMakers() {
    return machine('/_orbit/studio/makers').then(function (r) { S.makers = Array.isArray(r.makers) ? r.makers : []; draw(); }).catch(function () {});
  }
  // Inside Orbit (its Simple app): Orbit is already around it, so no button back to it.
  var embedded = (function () { try { return window.top !== window; } catch (e) { return true; } })();
  function drawBar() {
    var s = S.status || { state: 'off' };
    var st = s.state;
    var words = st === 'on' ? 'on' : st === 'starting' ? 'starting' : st === 'downloading' ? 'loading its models' : st === 'unconfigured' ? 'not set up' : st === 'error' ? 'not answering' : 'off';
    var price = s.costPerHour ? ' · $' + Number(s.costPerHour).toFixed(2) + '/h' : '';
    var btn = (st === 'on' ? '<button class="btn s" data-do="off">Turn off</button>' : st === 'off' ? '<button class="btn s a" data-do="power">Turn on</button>' : '');
    $('#bar').innerHTML = '<span class="st"><span class="dot ' + (st === 'on' ? 'on' : st === 'starting' || st === 'downloading' ? 'wait' : '') + '"></span>AI machine: <b>' + words + '</b>' + esc(price) + '</span>' + btn + (embedded ? '' : '<a class="btn s" href="/choose?ui=orbit">Orbit</a><a class="btn s" href="/open/">Open Studio</a>');
  }
  function power() {
    if (S.status && S.status.pickGpu) return gpuSheet();
    return start(undefined);
  }
  function start(gpu, provider, tier) {
    S.busy = 'power';
    var body = { action: 'start', gpu: gpu };
    if (provider) body.provider = provider;
    if (tier) body.tier = tier;
    return api('/api/ai', { method: 'POST', body: body }).then(function (s) { closeSheet(); setStatus(s); }).catch(function (err) { alert(err.message); }).then(function () { S.busy = ''; });
  }
  // The Turn on sheet: with both Runpod and GPU.ai set up, where to run it first, then GPU.ai's GPUs or
  // Runpod's speeds; with only GPU.ai, its GPUs straight away.
  function sheetHtml(sh) {
    var money = function (n) { return '$' + Number(n).toFixed(2) + '/h'; };
    var acts = function (primary, back) { return '<div class="acts">' + primary + (back ? '<button class="btn" data-do="back">Back</button>' : '') + '<button class="btn" data-do="close">Cancel</button></div>'; };
    var many = sh.providers.length > 1;
    if (sh.step === 'wait') return '<div class="in" role="dialog" aria-label="Turn on"><p class="kick">Turn on</p><h2>One moment</h2><p class="note">Looking…</p></div>';
    if (sh.step === 'error') return '<div class="in" role="dialog" aria-label="Turn on"><p class="kick">Turn on</p><h2>Could not look</h2><p class="note bad">' + esc(sh.err) + '</p>' + acts('', false) + '</div>';
    var forWho = '<p class="for"><b>For your makers</b> (your AI machine): pictures, videos, 3D, the Style Changer and the Lab. <b>Not the writer:</b> it picks its own small GPU by itself, so you never choose one for it.</p>';
    if (sh.step === 'provider') {
      return '<div class="in" role="dialog" aria-label="Where should your makers run?"><p class="kick">Turn on</p><h2>Where should your makers run?</h2>' + forWho + '<p class="note">You pay by the hour, only while it is on. One machine at a time: to move it, turn it off first.</p>' +
        sh.providers.map(function (p) {
          return '<button class="gpu" data-provider="' + esc(p.id) + '" aria-pressed="' + (p.id === sh.provider) + '"><span>' + esc(p.label) + '<small>' + esc(p.blurb) + '</small></span><span>' + (p.fromPrice != null ? 'from ' + money(p.fromPrice) : '') + (p.id === sh['default'] ? '<small>usual</small>' : '') + '</span></button>';
        }).join('') + acts('<button class="btn p" data-do="next">Continue</button>', false) + '</div>';
    }
    if (sh.step === 'speed') {
      var rp = sh.providers.filter(function (p) { return p.id === 'runpod'; })[0];
      var tiers = (rp && rp.tiers) || [];
      return '<div class="in" role="dialog" aria-label="Pick a speed for your makers"><p class="kick">Turn on</p><h2>Pick a speed for your makers</h2>' + forWho + '<p class="note">Runpod gives the machine one of its GPUs, by the hour.</p>' +
        tiers.map(function (t) { return '<button class="gpu" data-tier="' + esc(t.id) + '" aria-pressed="' + (t.id === sh.tier) + '"><span>' + esc(t.label) + ' · ' + esc(t.gpuName) + '<small>' + esc(t.speed) + '</small></span><span>' + money(t.pricePerHour) + '</span></button>'; }).join('') +
        acts('<button class="btn p" data-do="go"' + (sh.tier ? '' : ' disabled') + '>Turn on at Runpod</button>', many) + '</div>';
    }
    var list = sh.options;
    return '<div class="in" role="dialog" aria-label="Pick a GPU for your makers"><p class="kick">Turn on</p><h2>Pick a GPU for your makers</h2>' + forWho + '<p class="note">Every GPU free right now, cheapest first.</p>' +
      (list.length ? list.map(function (o) {
        return '<button class="gpu" data-gpu="' + esc(o.gpu) + '" aria-pressed="' + (o.gpu === sh.gpu) + '"><span>' + esc(o.name) + (o.memoryGb ? ' ' + o.memoryGb + ' GB' : '') + '<small>' + esc(o.note) + '</small></span><span>' + money(o.pricePerHour) + (o.gpu === sh.recommended ? '<small>suggested</small>' : '') + '</span></button>';
      }).join('') : '<p class="note">No GPU is free on GPU.ai right now. ' + (many ? 'Go back and try Runpod, or try again in a few minutes.' : 'Try again in a few minutes.') + '</p>') +
      acts('<button class="btn p" data-do="go"' + (sh.gpu ? '' : ' disabled') + '>Turn on</button>', many) + '</div>';
  }
  function gpuSheet() {
    var box = document.createElement('div');
    box.className = 'sheet';
    document.body.appendChild(box);
    var sh = { step: 'wait', providers: [], provider: '', options: [], recommended: null, gpu: null, tier: null, err: '' };
    sh['default'] = null;
    var draw = function () { box.innerHTML = sheetHtml(sh); };
    draw();
    api('/api/ai/gpus').then(function (r) {
      sh.options = r.options || [];
      sh.recommended = r.recommended || null;
      sh.gpu = sh.recommended || (sh.options[0] && sh.options[0].gpu) || null;
      sh.providers = r.providers && r.providers.length > 1 ? r.providers : [];
      if (sh.providers.length) {
        sh['default'] = r['default'] || sh.providers[0].id;
        sh.provider = sh['default'];
        var rp = sh.providers.filter(function (p) { return p.id === 'runpod'; })[0];
        sh.tier = rp && rp.tiers && rp.tiers[0] ? rp.tiers[0].id : null;
        sh.step = 'provider';
      } else sh.step = 'gpu';
      draw();
    }).catch(function (err) { sh.step = 'error'; sh.err = err.message; draw(); });
    box.addEventListener('click', function (e) {
      var g = e.target.closest('[data-gpu]'), pv = e.target.closest('[data-provider]'), t = e.target.closest('[data-tier]'), d = e.target.closest('[data-do]');
      if (g) { sh.gpu = g.getAttribute('data-gpu'); return draw(); }
      if (pv) { sh.provider = pv.getAttribute('data-provider'); return draw(); }
      if (t) { sh.tier = t.getAttribute('data-tier'); return draw(); }
      var act = d && d.getAttribute('data-do');
      if (act === 'next') { sh.step = sh.provider === 'runpod' ? 'speed' : 'gpu'; return draw(); }
      if (act === 'back') { sh.step = 'provider'; return draw(); }
      if (act === 'go') {
        if (sh.step === 'speed' && sh.tier) return start(undefined, 'runpod', sh.tier);
        if (sh.step === 'gpu' && sh.gpu) return start(sh.gpu, sh.providers.length > 1 ? 'gpuai' : undefined);
      }
      if (act === 'close' || e.target === box) closeSheet();
    });
  }
  function closeSheet() { var s = $('.sheet'); if (s) s.remove(); }
  function off() {
    if (!confirm('Turn the AI machine off? It stops costing money.')) return;
    api('/api/ai', { method: 'POST', body: { action: 'stop' } }).then(setStatus).catch(function (err) { alert(err.message); });
  }

  // ---- makers: every one for this kind; tapping one not loaded puts it in line
  function makersFor() {
    var kind = S.kind;
    if (!S.makers) return [{ id: DEFAULT[kind], name: NAME[DEFAULT[kind]], installed: false, off: true }];
    var kinds = kind === 'edit' ? ['edit', 'upscale'] : kind === 'vedit' ? ['videoedit'] : [kind];
    var list = S.makers.filter(function (m) { return kinds.indexOf(m.kind) >= 0 && (m.installed || m.wanted || m.loadable); });
    var at = function (m) { return m.installed ? 0 : m.line || (m.wanted ? 98 : 99); };
    return list.map(function (m, i) { return { m: m, i: i }; }).sort(function (a, b) { return at(a.m) - at(b.m) || a.i - b.i; }).map(function (x) { return x.m; });
  }
  function chosenMaker() {
    var list = makersFor();
    return list.filter(function (m) { return m.id === S.maker; })[0] || list.filter(function (m) { return m.installed; })[0] || list[0] || null;
  }
  // What the chosen maker needs (as the machine counts it): video, audio, photo, target (words).
  function taskOf(m) { return m && m.tasks && m.tasks.length ? (m.tasks.indexOf(S.task) >= 0 ? S.task : m.tasks[0]) : ''; }
  function needs(m) {
    var n = ((m && m.needs) || []).slice(), t = taskOf(m);
    if (t === 'replace') n.push('target');
    if (t === 'motion') n.push('photo');
    return n;
  }
  var has = function (m, x) { return needs(m).indexOf(x) >= 0; };
  /** Sharpening, 3D, erasing, swapping and a talking photo need no description. */
  function wordsOptional(m) {
    return S.kind === 'model3d' || Boolean(m && (m.kind === 'upscale' || (m.kind === 'videoedit' && !(m.tasks && m.tasks.length)) || has(m, 'audio')));
  }
  /** How many photos this one takes (0: none). */
  function photoSlots(m) {
    if (S.kind === 'model3d') return 1;
    if (S.kind === 'edit') return m && m.kind === 'upscale' ? 1 : 2;
    if (S.kind === 'video' || has(m, 'photo')) return 1;
    return 0;
  }
  var photoMode = function () { return photoSlots(chosenMaker()) > 0; };
  /** A photo is a must (not just a start). */
  function photoNeeded(m) { return S.kind === 'edit' || S.kind === 'model3d' || has(m, 'photo'); }
  var swapping = function (m) { return Boolean(m && m.kind === 'videoedit' && has(m, 'photo') && has(m, 'target')); };
  function makerState(m) {
    if (m.off) return 'when the machine is on';
    if (m.installed) return 'ready';
    if (m.wanted) return (m.percent || 0) + '%' + (m.line > 1 ? ' · ' + nth(m.line) + ' in line' : '');
    return 'tap to load';
  }
  function nth(n) { var t = n % 100; return n + (t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function pickMaker(id) {
    S.maker = id;
    save();
    var m = (S.makers || []).filter(function (x) { return x.id === id; })[0];
    if (m && !m.installed && !m.wanted && m.loadable) {
      machine('/_orbit/studio/makers/load', { method: 'POST', body: { id: id, first: false } }).then(function (r) { if (Array.isArray(r.makers)) S.makers = r.makers; draw(); }).catch(function (err) { S.note = err.message; draw(); });
    }
    draw();
  }

  // ---- making it
  function stylesFor(m) { return m ? (S.makers || []).filter(function (x) { return x.kind === 'style' && x['for'] === m.id && x.installed; }) : []; }
  function make(prompt) {
    var m = chosenMaker();
    var k = S.kind;
    var body = { kind: k === 'video' || k === 'vedit' ? 'video' : k === 'model3d' ? 'model3d' : 'image', maker: m ? m.id : DEFAULT[k], prompt: k === 'model3d' ? '' : (prompt || S.prompt).trim() };
    if (k === 'image' || k === 'video') body.size = S.size;
    if (k === 'video') body.seconds = S.seconds;
    if (k === 'image' && S.style && stylesFor(m).some(function (x) { return x.id === S.style; })) body.style = S.style;
    var useChar = S.character && charOk(m);
    if (useChar) body.character = S.character;
    if (photoMode() && !(useChar && swapping(m))) {
      var first = S.photos[0];
      if (k === 'video') {
        // A video starts from the picture (and may end on another).
        if (first) { if (first.item) body.fromItem = first.item; else body.image = first.src; }
        if (first && S.end && !has(m, 'audio')) { if (S.end.item) body.toItem = S.end.item; else body.endImage = S.end.src; }
      } else {
        if (first && first.item) body.fromItem = first.item;
        var ups = S.photos.filter(function (x) { return !x.item; }).map(function (x) { return x.src; });
        var more = S.photos.slice(1).filter(function (x) { return x.item; }).map(function (x) { return x.item; });
        if (ups.length) body.images = ups.slice(0, 2);
        if (more.length) body.imageItems = more;
      }
    }
    if (has(m, 'video') && S.video) { if (S.video.item) body.videoItem = S.video.item; else body.videoUpload = S.video.upload; }
    if (has(m, 'audio') && S.audio) body.audioUpload = S.audio.upload;
    if (has(m, 'target')) body.target = S.target.trim();
    if (taskOf(m)) body.task = taskOf(m);
    return machine('/_orbit/studio/jobs', { method: 'POST', body: body });
  }
  function ready() {
    if (!on()) { S.note = 'Turn the AI machine on first (the button at the top).'; return false; }
    var m = chosenMaker();
    if (has(m, 'video') && !S.video) { S.note = 'Add the video to work on first (step 3).'; return false; }
    if (has(m, 'audio') && !S.audio) { S.note = 'Add a voice recording or a song first (step 3).'; return false; }
    if (photoNeeded(m) && !S.photos.length && !(S.character && swapping(m))) { S.note = 'Add a photo first (step 3).'; return false; }
    if (has(m, 'target') && !S.target.trim()) { S.note = (swapping(m) ? 'Say who to replace' : taskOf(m) === 'replace' ? 'Say what to replace' : 'Say what to erase') + ' first (step 3).'; return false; }
    if (!wordsOptional(m) && !S.prompt.trim()) { S.note = 'Describe it first (step 3), or tap Do it for me there.'; return false; }
    return true;
  }
  function makeOne() {
    if (!ready()) { draw(); return; }
    S.busy = 'make'; S.note = ''; draw();
    make().then(function (j) { S.jobs.unshift(j); poll(); }).catch(function (err) { S.note = err.message; }).then(function () { S.busy = ''; draw(); });
  }
  function makeAll() {
    if (!on()) { S.note = 'Turn the AI machine on first (the button at the top).'; draw(); return; }
    var scenes = (S.story && S.story.scenes) || [];
    var i = 0, ok = 0;
    S.busy = 'all'; S.note = ''; draw();
    (function next() {
      if (i >= scenes.length) { S.busy = ''; S.note = ok + ' of ' + scenes.length + ' scenes are in the queue. They land in your gallery as they finish.'; poll(); draw(); return; }
      make(scenes[i++].prompt).then(function (j) { ok++; S.jobs.unshift(j); }, function (err) { S.note = err.message; }).then(function () { draw(); next(); });
    })();
  }
  var timer = null;
  var final = function (j) { return j.status === 'done' || j.status === 'error' || j.status === 'stopped'; };
  function poll() {
    clearTimeout(timer);
    var live = S.jobs.filter(function (j) { return !final(j); });
    if (!live.length) return;
    timer = setTimeout(function () {
      Promise.all(live.map(function (j) { return machine('/_orbit/studio/jobs/' + encodeURIComponent(j.id)).then(function (n) { S.jobs = S.jobs.map(function (x) { return x.id === n.id ? n : x; }); }, function () {}); })).then(function () { draw(); poll(); });
    }, 3000);
  }
  function stop(id) {
    machine('/_orbit/studio/jobs/' + encodeURIComponent(id) + '/cancel', { method: 'POST', body: {} }).then(function () { S.jobs = S.jobs.map(function (x) { return x.id === id ? Object.assign({}, x, { status: 'stopped' }) : x; }); draw(); }).catch(function (err) { S.note = err.message; draw(); });
  }
  var abs = function (u) { return /^https?:/.test(u) ? u : (S.grant ? S.grant.url : '') + u; };
  function media(it, big) {
    if (!it) return '';
    var url = abs(it.url);
    if (it.kind === 'video') return '<video src="' + esc(url) + '" controls playsinline loop' + (big ? '' : ' preload="metadata"') + '></video>';
    if (it.kind === 'model3d') return (it.poster ? '<img src="' + esc(abs(it.poster)) + '" alt="3D object">' : '') + '<p class="note"><a href="' + esc(url) + '" download>Download the 3D file (.glb)</a></p>';
    return '<img src="' + esc(url) + '" alt="What was made">';
  }
  function jobView() {
    if (!S.jobs.length) return '';
    return S.jobs.slice(0, 8).map(function (j) {
      if (j.status === 'done' && j.item) return '<div class="out">' + media(j.item, true) + '<p class="note">In your gallery too.</p></div>';
      if (j.status === 'error') return '<p class="note bad">' + esc(j.error || 'It did not work.') + '</p>';
      if (j.status === 'stopped') return '<p class="note">Stopped.</p>';
      var where = j.position ? nth(j.position) + ' in line' : j.status === 'running' ? 'Making it…' : 'Waiting…';
      return '<div class="scene"><p>' + esc((j.prompt || NOUN[S.kind] || 'It') .slice(0, 80)) + '</p><p class="note">' + esc(where) + (j.etaSeconds ? ' · about ' + Math.max(1, Math.round(j.etaSeconds / 60)) + ' min' : '') + '</p><div class="prog"><span style="width:' + (j.progress || 0) + '%"></span></div><div class="acts"><button class="btn s" data-stop="' + esc(j.id) + '">Stop</button></div></div>';
    }).join('');
  }

  // ---- photos (your own, shrunk on the phone) and your gallery
  function shrink(file, max) {
    return new Promise(function (ok, bad) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('That picture could not be read.')); };
      img.src = url;
    });
  }
  function addFile(file) {
    if (!file) return;
    var n = photoSlots(chosenMaker()) || 1;
    shrink(file, 1920).then(function (src) { S.photos = S.photos.concat([{ src: src }]).slice(0, n); S.note = ''; draw(); }, function (err) { S.note = err.message; draw(); });
  }
  function addEnd(file) {
    if (!file) return;
    shrink(file, 1920).then(function (src) { S.end = { src: src }; S.note = ''; draw(); }, function (err) { S.note = err.message; draw(); });
  }
  // A video or a voice/song goes to the AI machine first (kept there a day), then the job names it.
  function send(file, what) {
    if (!file) return;
    if (!on()) { S.note = 'Turn the AI machine on first: the ' + what + ' goes to it.'; draw(); return; }
    S.busy = what; S.note = ''; draw();
    grant().then(function (g) {
      if (!g) throw new Error('Your AI machine is not on yet.');
      return fetch(g.url + '/_orbit/studio/uploads', { method: 'POST', headers: { 'content-type': file.type || 'application/octet-stream', authorization: 'Bearer ' + g.token }, body: file }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (b) {
          if (!r.ok || !b.id) throw new Error((b.error && (b.error.message || b.error)) || 'That ' + what + ' could not be sent.');
          return b;
        });
      });
    }).then(function (b) {
      if (what === 'video') S.video = { upload: b.id, name: file.name || 'your video' };
      else S.audio = { upload: b.id, name: file.name || 'your recording' };
    }).catch(function (err) { S.note = err instanceof TypeError ? 'Could not reach your AI machine.' : err.message; }).then(function () { S.busy = ''; draw(); });
  }

  // ---- characters (made-up adults saved in Orbit's Make): one stands in for a person
  function loadChars() {
    return machine('/_orbit/studio/characters').then(function (r) { S.chars = (r.characters || []).filter(function (c) { return c.status === 'ready'; }); draw(); }).catch(function () { S.chars = []; });
  }
  function charOk(m) { return S.kind === 'image' || (S.kind === 'video' && !has(m, 'audio')) || swapping(m); }

  // ---- Batch: many takes on one idea, written by the NVIDIA writer, all queued
  function doBatch() {
    var n = Math.max(2, Math.min(12, Number(S.batchN) || 6));
    var system = 'You write ' + n + ' different prompts for an AI ' + what() + ' maker: variations on one idea (different people, poses, places, light, camera' + (S.kind === 'video' ? ', motion' : '') + '). Each one paragraph of 40 to 90 words. Reply with JSON only: {"prompts":["...","..."]}';
    return write(system, 'The idea: ' + (S.prompt.trim() || 'surprise me with sensual scenes'), Math.min(8192, 300 + n * 260)).then(function (t) {
      var a = t.indexOf('{'), b = t.lastIndexOf('}'), j = null;
      try { j = JSON.parse(t.slice(a, b + 1)); } catch (err) {}
      var list = j && Array.isArray(j.prompts) ? j.prompts.map(String).filter(Boolean) : [];
      if (!list.length) throw new Error('The prompts came back in pieces. Try again.');
      S.story = { title: 'Batch: ' + list.length + ' takes', characters: '', batch: true, scenes: list.map(function (p) { return { story: '', prompt: p }; }) };
    });
  }

  // ---- Rig it: bones and skin weights for a 3D object in the gallery
  function rig(id) {
    machine('/_orbit/studio/jobs', { method: 'POST', body: { kind: 'model3d', maker: 'rig', prompt: '', fromItem: id } }).then(function (j) {
      S.jobs.unshift(j); poll();
      var g = $('#gal'); if (g) g.remove();
      S.view = null; go(STEPS.length - 1); S.note = 'Rigging it: the rigged object lands in your gallery in a few minutes.'; draw();
    }).catch(function (err) { S.note = err.message; var g = $('#gal'); if (g) g.remove(); draw(); });
  }
  var rigHere = function () { return (S.makers || []).some(function (m) { return m.id === 'rig' && (m.installed || m.wanted || m.loadable); }); };
  function loadItems() {
    // Machine off: the gallery kept in cloud storage (to look at; using one needs the machine).
    var get = on() ? machine('/_orbit/studio/items') : api('/api/gallery');
    return get.then(function (r) { S.items = (r.items || []).slice(0, 60); if (!on() && r.configured === false) S.items = []; draw(); sheetDraw(); }).catch(function (err) { S.items = []; S.note = err.message; draw(); sheetDraw(); });
  }
  function gallerySheet(pick) {
    S.galPick = pick || '';
    var box = document.createElement('div'); box.className = 'sheet'; box.id = 'gal';
    box.innerHTML = '<div class="in" role="dialog" aria-label="Your gallery"><p class="kick">Gallery</p><h2>Your gallery</h2><div id="galbody"><p class="note">Loading…</p></div><div class="acts"><button class="btn" data-do="galclose">Close</button></div></div>';
    document.body.appendChild(box);
    S.view = null;
    loadItems();
  }
  function sheetDraw() {
    var b = $('#galbody'); if (!b) return;
    if (S.view) {
      var it = S.view;
      var acts = !on() ? '<p class="note">Turn the AI machine on to work on this one.</p>' : it.kind === 'image'
        ? (S.galPick === 'end' ? '<button class="btn a" data-useend="' + esc(it.id) + '">End on this picture</button>' : '<button class="btn a" data-usepic="' + esc(it.id) + '">Use as my photo</button>')
        : it.kind === 'video' ? '<button class="btn a" data-usevid="' + esc(it.id) + '">Work on this video</button>'
        : it.kind === 'model3d' && !it.rigged && rigHere() ? '<button class="btn a" data-rig="' + esc(it.id) + '">Rig it</button>' : '';
      b.innerHTML = '<div class="out">' + media(it, true) + '</div><p class="note">' + esc((it.prompt || '').slice(0, 200)) + '</p><div class="acts">' + acts + '<button class="btn" data-do="galback">Back</button></div>';
      return;
    }
    b.innerHTML = !S.items ? '<p class="note">Loading…</p>' : !S.items.length ? '<p class="note">Nothing here yet.</p>' : '<div class="grid">' + S.items.slice(0, 90).map(function (it) {
      var t = it.thumbUrl || (it.kind === 'image' ? it.url : it.poster || '');
      return '<button class="tile" data-view="' + esc(it.id) + '" aria-label="' + esc((it.prompt || it.kind).slice(0, 60)) + '">' + (t ? '<img loading="lazy" src="' + esc(abs(t)) + '" alt="">' : '<span>' + esc(it.kind) + '</span>') + (it.kind !== 'image' ? '<i>' + (it.kind === 'video' ? '▶' : '3D') + '</i>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function usePic(id) {
    var it = (S.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var pic = { item: it.id, src: abs(it.thumbUrl || it.url) };
    if (S.galPick === 'end') S.end = pic;
    else S.photos = S.photos.concat([pic]).slice(0, photoSlots(chosenMaker()) || 1);
    var g = $('#gal'); if (g) g.remove();
    S.view = null; S.note = ''; draw();
  }
  function useVid(id) {
    var it = (S.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    if (S.kind !== 'vedit') { S.kind = 'vedit'; S.maker = ''; S.photos = []; S.end = null; S.style = ''; }
    S.video = { item: it.id, name: (it.prompt || 'a gallery video').slice(0, 60) };
    // A fresh start for the change (as Orbit does): the last words don't carry over.
    S.prompt = ''; S.target = '';
    var g = $('#gal'); if (g) g.remove();
    S.view = null; S.note = ''; save(); go(STEPS.indexOf('maker'));
  }

  // ---- "Do it for me" on every step
  function doIt() {
    var step = STEPS[S.step];
    if (step === 'what') { S.kind = S.kind || 'image'; go(1); }
    else if (step === 'maker') { var m = chosenMaker(); if (m) S.maker = m.id; go(2); }
    else if (step === 'describe') { if (S.kind === 'model3d' || (wordsOptional(chosenMaker()) && !S.prompt.trim() && S.kind !== 'video')) go(3); else busy('write', doPrompt()); }
    else if (step === 'extras') { if (!S.size) S.size = 'portrait'; go(4); }
    else makeOne();
    save();
  }
  function busy(what, p) {
    S.busy = what; S.note = ''; draw();
    p.catch(function (err) { S.note = err.message; }).then(function () { S.busy = ''; draw(); });
  }

  // ---- the steps
  // A written story (Eros, in the AI Center) or a batch: every scene's prompt, to use, multiply or make.
  function storyHtml() {
    return '<div class="story"><h3>' + esc(S.story.title) + '</h3>' + (S.story.characters ? '<p class="note">' + esc(S.story.characters) + '</p>' : '') +
      S.story.scenes.map(function (s, i) { return '<div class="scene"><p>' + esc(s.story) + '</p><p class="pr">' + esc(s.prompt) + '</p><div class="acts"><button class="btn s" data-use="' + i + '">Use this prompt</button><button class="btn s" data-smore="' + i + '">More like it (Lab)</button></div></div>'; }).join('') +
      '<div class="acts"><button class="btn a" data-do="all"' + (S.busy ? ' disabled' : '') + '>' + (S.busy === 'all' ? 'Sending…' : 'Make all ' + S.story.scenes.length + (S.story.batch ? '' : ' scenes')) + '</button></div></div>';
  }
  function chip(attr, val, cur, label) { return '<button class="chip" ' + attr + '="' + esc(val) + '" aria-pressed="' + (String(val) === String(cur)) + '">' + esc(label) + '</button>'; }
  function body(step) {
    if (step === 'what') {
      return '<div class="choices" role="radiogroup" aria-label="What to make">' + KINDS.map(function (k) {
        return '<button class="ch" data-kind="' + k[0] + '" role="radio" aria-checked="' + (S.kind === k[0]) + '" aria-pressed="' + (S.kind === k[0]) + '"><span class="n">' + k[1] + '</span><span class="s">' + k[2] + '</span></button>';
      }).join('') + '</div>';
    }
    if (step === 'maker') {
      var c = chosenMaker();
      var list = makersFor();
      return '<div class="choices" role="radiogroup" aria-label="Maker">' + list.map(function (m) {
        var sel = c && c.id === m.id;
        return '<button class="ch" data-maker="' + esc(m.id) + '" role="radio" aria-checked="' + sel + '" aria-pressed="' + sel + '"><span class="n">' + esc(m.name) + '</span><span class="s">' + esc(makerState(m)) + '</span></button>';
      }).join('') + '</div>' + (S.makers ? '<p class="note">Tap makers that aren’t loaded in the order you want them: each one joins the line.</p>' : '<p class="note">Turn your AI machine on to see every maker.</p>');
    }
    if (step === 'describe') {
      var e = S.eros;
      var story = S.story && S.story.batch ? storyHtml() : '';
      var writers = S.writers && S.writers.length ? '<label class="f" for="writer">Writer (NVIDIA, unfiltered)</label><select id="writer" class="sel">' +
        '<option value=""' + (S.writer ? '' : ' selected') + '>Automatic \u00b7 the best one answering</option>' +
        S.writers.map(function (id) { return '<option value="' + esc(id) + '"' + (S.writer === id ? ' selected' : '') + '>' + esc(writerName(id)) + '</option>'; }).join('') + '</select>' : '';
      var m3 = chosenMaker(), slots = photoSlots(m3), inputs = '';
      var addPics = function (more, id, pick) { return more ? '<label class="btn s a pick">Add a photo<input type="file" accept="image/*" id="' + id + '" class="hide"></label><button class="btn s" data-do="' + pick + '">From your gallery</button>' : ''; };
      if (has(m3, 'video')) {
        inputs += '<label class="f">The video to work on</label>' + (S.video ? '<div class="row"><span class="chip" aria-pressed="true">' + esc(S.video.name) + '</span><button class="btn s" data-do="rmvid">Remove</button></div>'
          : '<div class="row"><label class="btn s a pick">' + (S.busy === 'video' ? 'Sending…' : 'Add a video') + '<input type="file" accept="video/*" id="vid" class="hide"></label><button class="btn s" data-do="gal">From your gallery</button></div>');
      }
      if (taskOf(m3)) inputs += '<label class="f">What to do</label><div class="row" role="group" aria-label="What to do">' + m3.tasks.map(function (t) { return chip('data-task', t, taskOf(m3), TASKS[t] || t); }).join('') + '</div>';
      if (has(m3, 'target')) inputs += '<label class="f" for="target">' + (swapping(m3) ? 'Who to replace' : taskOf(m3) === 'replace' ? 'What to replace' : 'What to erase') + '</label><input type="text" id="target" value="' + esc(S.target) + '" placeholder="' + (swapping(m3) ? 'the man in the red jacket' : 'the red car') + '">';
      if (has(m3, 'audio')) {
        inputs += '<label class="f">A voice recording or a song</label>' + (S.audio ? '<div class="row"><span class="chip" aria-pressed="true">' + esc(S.audio.name) + '</span><button class="btn s" data-do="rmaud">Remove</button></div>'
          : '<div class="row"><label class="btn s a pick">' + (S.busy === 'audio' ? 'Sending…' : 'Add a recording') + '<input type="file" accept="audio/*" id="aud" class="hide"></label></div>');
      }
      var photos = '';
      if (slots && !(S.character && swapping(m3))) {
        var label = S.kind === 'model3d' ? 'One picture of the thing' : S.kind === 'edit' ? (slots > 1 ? 'Your photo (add a second to combine)' : 'Your picture') : has(m3, 'audio') ? 'The photo that talks or sings' : swapping(m3) ? 'A photo of the new person' : taskOf(m3) === 'motion' ? 'A photo of who should move' : 'Start from a picture (optional)';
        photos = '<label class="f">' + label + '</label><div class="row">' + S.photos.map(function (p, i) { return '<span class="thumb"><img src="' + esc(p.src) + '" alt="Your photo ' + (i + 1) + '"><button class="x" data-rmphoto="' + i + '" aria-label="Remove photo ' + (i + 1) + '">×</button></span>'; }).join('') +
          '</div><p class="note">Only use photos you have the right to use. Anything involving minors, or making sexual pictures of a real person, is a crime and may be prosecuted.</p><div class="row">' + addPics(S.photos.length < slots, 'photo', 'gal') + '</div>';
        // A video can end on a second picture (first and last frame).
        if (S.kind === 'video' && !has(m3, 'audio') && S.photos.length) {
          photos += '<label class="f">End on a picture (optional)</label><div class="row">' + (S.end ? '<span class="thumb"><img src="' + esc(S.end.src) + '" alt="End picture"><button class="x" data-do="rmend" aria-label="Remove end picture">×</button></span>' : addPics(true, 'endpic', 'galend')) + '</div>';
        }
      }
      if (S.kind === 'model3d') return photos + '<p class="note">No words needed: it makes the 3D object from the picture. Best with one thing on a plain background.</p>';
      var opt = wordsOptional(m3);
      if (S.kind === 'vedit' && m3 && m3.id === 'video-sharpen') return inputs + '<p class="note">No words needed: it makes the video twice as large and crisper.</p>';
      photos = inputs + photos;
      return photos + writers + '<textarea id="prompt" aria-label="Describe it" placeholder="' + (opt ? 'Optional: ' : '') + (S.kind === 'vedit' || S.kind === 'edit' ? 'the change you want…' : 'Who, what, where, the light, the mood…') + '">' + esc(S.prompt) + '</textarea>' +
        '<div class="acts"><a class="btn a" href="#ai" data-tab="ai">Eros story writer</a><button class="btn a" data-do="batch" aria-expanded="' + Boolean(S.batchOpen) + '">Batch</button><button class="btn s" data-do="clear">Clear</button></div>' +
        (S.batchOpen ? '<div class="story" aria-label="Batch"><p class="kick">Batch</p><p class="dek">Many takes on the words above (or a surprise), written for you and all put in line.</p><label class="f">How many</label><div class="row" role="group" aria-label="How many">' + [4, 6, 10].map(function (n) { return chip('data-batch', n, S.batchN, String(n)); }).join('') + '</div>' +
          '<div class="acts"><button class="btn p" data-do="writebatch"' + (S.busy ? ' disabled' : '') + '>' + (S.busy === 'batch' ? 'Writing…' : 'Write ' + S.batchN + ' prompts') + '</button></div></div>' : '') +
story;
    }
    if (step === 'extras') {
      var cm = chosenMaker(), st = S.kind === 'image' ? stylesFor(cm) : [];
      var styleRow = st.length ? '<label class="f">Style</label><div class="row" role="group" aria-label="Style">' + chip('data-style', '', S.style, 'No style') + st.map(function (x) { return chip('data-style', x.id, S.style, x.name); }).join('') + '</div>' : '';
      var chars = charOk(cm) && S.chars && S.chars.length ? '<label class="f">A character (made-up adults you saved in Orbit)</label><div class="row" role="group" aria-label="Character">' + chip('data-char', '', S.character, 'No character') + S.chars.map(function (c) { return chip('data-char', c.id, S.character, c.name); }).join('') + '</div>' : '';
      if (S.kind === 'edit' || S.kind === 'model3d' || S.kind === 'vedit') return chars || '<p class="note">Nothing to set for ' + (S.kind === 'edit' ? 'an edit' : S.kind === 'vedit' ? 'a video edit' : 'a 3D object') + '. Go on to make it.</p>';
      return chars + styleRow + '<label class="f">Shape</label><div class="row" role="group" aria-label="Shape">' + chip('data-size', 'portrait', S.size, 'Portrait') + chip('data-size', 'square', S.size, 'Square') + chip('data-size', 'landscape', S.size, 'Landscape') + '</div>' +
        (S.kind === 'video' ? '<label class="f">Length</label><div class="row" role="group" aria-label="Length">' + chip('data-sec', 5, S.seconds, '5 seconds') + chip('data-sec', 10, S.seconds, '10 seconds') + '</div>' : '');
    }
    var m = chosenMaker();
    return '<ul class="sum"><li><span>What</span><span>' + (S.kind === 'video' ? 'A video, ' + S.seconds + ' s' : 'A ' + NOUN[S.kind]) + '</span></li><li><span>Maker</span><span>' + esc(m ? m.name : '') + '</span></li>' + (S.kind === 'image' || S.kind === 'video' ? '<li><span>Shape</span><span>' + esc(S.size) + '</span></li>' : '<li><span>' + (S.kind === 'vedit' ? 'Video' : 'Photos') + '</span><span>' + (S.kind === 'vedit' ? esc(S.video ? S.video.name : 'none yet') : S.photos.length) + '</span></li>') + '' + (S.kind === 'model3d' ? '' : '<li><span>Words</span><span>' + esc(S.prompt.trim() ? S.prompt.trim().slice(0, 140) + (S.prompt.length > 140 ? '…' : '') : 'none yet') + '</span></li>') + '</ul>' +
      '<div class="acts"><button class="btn p" data-do="make"' + (S.busy ? ' disabled' : '') + '>' + (S.busy === 'make' ? 'Sending…' : 'Make it') + '</button></div>' + jobView();
  }
  function go(i) { S.step = Math.max(0, Math.min(STEPS.length - 1, i)); S.note = ''; draw(); window.scrollTo(0, 0); }
  function draw() {
    var step = STEPS[S.step];
    var label = step === 'describe' && S.busy === 'write' ? 'Writing…' : 'Do it for me';
    $('#dots').innerHTML = STEPS.map(function (s, i) { return '<button data-go="' + i + '"' + (i === S.step ? ' aria-current="step"' : '') + ' aria-label="Step ' + (i + 1) + ' of 5: ' + SHORT[s] + '">' + (i < 9 ? '0' : '') + (i + 1) + (i === S.step ? '&nbsp; ' + esc(SHORT[s].toUpperCase()) : '') + '</button>'; }).join('');
    $('#pane').innerHTML = '<section class="pane"><p class="kick">Step ' + (S.step + 1) + ' of 5</p><h1>' + TITLE[step] + '</h1>' + body(step) +
      (step === 'make' ? '' : '<div class="acts"><button class="btn a" data-do="doit"' + (S.busy ? ' disabled' : '') + '>' + label + '</button></div>') + (S.note ? '<p class="note' + (/not|first|can.t|did not|could not/i.test(S.note) ? ' bad' : '') + '" role="status">' + esc(S.note) + '</p>' : '') + '</section>';
    $('#back').classList.toggle('hide', S.step === 0);
    $('#back').textContent = S.step ? '← ' + SHORT[STEPS[S.step - 1]] : '';
    $('#next').classList.toggle('hide', S.step === STEPS.length - 1);
    $('#next').textContent = S.step < STEPS.length - 1 ? SHORT[STEPS[S.step + 1]] + ' →' : '';
  }

  // ---- taps, typing and swipes
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'back') return go(S.step - 1);
    if (t.id === 'next') return go(S.step + 1);
    if (t.hasAttribute('data-go')) return go(Number(t.getAttribute('data-go')));
    if (t.hasAttribute('data-kind')) { if (S.kind !== t.getAttribute('data-kind')) { S.photos = []; S.end = null; S.video = null; S.audio = null; S.target = ''; S.task = ''; S.style = ''; } S.kind = t.getAttribute('data-kind'); S.maker = ''; save(); return go(1); }
    if (t.hasAttribute('data-task')) { S.task = t.getAttribute('data-task'); return draw(); }
    if (t.hasAttribute('data-char')) { S.character = t.getAttribute('data-char'); return draw(); }
    if (t.hasAttribute('data-batch')) { S.batchN = Number(t.getAttribute('data-batch')); return draw(); }
    if (t.hasAttribute('data-useend')) { S.galPick = 'end'; return usePic(t.getAttribute('data-useend')); }
    if (t.hasAttribute('data-usevid')) return useVid(t.getAttribute('data-usevid'));
    if (t.hasAttribute('data-rig')) return rig(t.getAttribute('data-rig'));
    if (t.hasAttribute('data-maker')) return pickMaker(t.getAttribute('data-maker'));
    if (t.hasAttribute('data-stop')) return stop(t.getAttribute('data-stop'));
    if (t.hasAttribute('data-style')) { S.style = t.getAttribute('data-style'); return draw(); }
    if (t.hasAttribute('data-rmphoto')) { S.photos.splice(Number(t.getAttribute('data-rmphoto')), 1); return draw(); }
    if (t.hasAttribute('data-view')) { S.view = (S.items || []).filter(function (x) { return x.id === t.getAttribute('data-view'); })[0] || null; return sheetDraw(); }
    if (t.hasAttribute('data-usepic')) return usePic(t.getAttribute('data-usepic'));
    if (t.hasAttribute('data-size')) { S.size = t.getAttribute('data-size'); save(); return draw(); }
    if (t.hasAttribute('data-sec')) { S.seconds = Number(t.getAttribute('data-sec')); save(); return draw(); }
    if (t.hasAttribute('data-heat')) { S.eros.heat = t.getAttribute('data-heat'); save(); return draw(); }
    if (t.hasAttribute('data-scenes')) { S.eros.scenes = Number(t.getAttribute('data-scenes')); save(); return draw(); }
    if (t.hasAttribute('data-use')) { S.prompt = S.story.scenes[Number(t.getAttribute('data-use'))].prompt; save(); return go(STEPS.indexOf('describe')); }
    var d = t.getAttribute('data-do');
    if (d === 'doit') return doIt();
    if (d === 'gal') return gallerySheet();
    if (d === 'galend') return gallerySheet('end');
    if (d === 'rmend') { S.end = null; return draw(); }
    if (d === 'rmvid') { S.video = null; return draw(); }
    if (d === 'rmaud') { S.audio = null; return draw(); }
    if (d === 'batch') { S.batchOpen = !S.batchOpen; return draw(); }
    if (d === 'writebatch') return busy('batch', doBatch());
    if (d === 'galclose') { var gg = $('#gal'); if (gg) gg.remove(); return; }
    if (d === 'galback') { S.view = null; return sheetDraw(); }
    if (d === 'power') return power();
    if (d === 'off') return off();
    if (d === 'make') return makeOne();
    if (d === 'all') return makeAll();
    if (d === 'story') return busy('story', doStory());
    if (d === 'clear') { S.prompt = ''; save(); return draw(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'photo') { addFile(e.target.files && e.target.files[0]); e.target.value = ''; }
    if (e.target.id === 'endpic') { addEnd(e.target.files && e.target.files[0]); e.target.value = ''; }
    if (e.target.id === 'vid') { send(e.target.files && e.target.files[0], 'video'); e.target.value = ''; }
    if (e.target.id === 'aud') { send(e.target.files && e.target.files[0], 'audio'); e.target.value = ''; }
    if (e.target.id === 'writer') { S.writer = e.target.value; save(); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'prompt') S.prompt = e.target.value;
    if (e.target.id === 'target') S.target = e.target.value;
    if (e.target.id === 'eidea') S.eros.idea = e.target.value;
    if (e.target.id === 'ewho') S.eros.who = e.target.value;
    save();
  });
  var sx = null, sy = 0;
  document.addEventListener('touchstart', function (e) { var tag = e.target.tagName; sx = tag === 'TEXTAREA' || tag === 'INPUT' || e.target.closest('.sheet') ? null : e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (sx == null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (S.tab === 'make' && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) go(S.step + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // ---- the iPhone keyboard (in Safari and from the Home Screen)
  // The page doesn't get shorter when the keyboard comes up: the visual viewport does. While it is up,
  // what you type and its buttons stay above it, and above the bar iOS 26 floats over the page just
  // above the keyboard (AutoFill, hide keyboard), which the visual viewport doesn't count. Step
  // buttons at the bottom step aside; sheets fit in the space that is left.
  var UA = navigator.userAgent;
  var IOS = Number((UA.match(/iPhone OS (\d+)_/) || [])[1] || 0);
  var FLOAT_BAR = /iPhone/.test(UA) && Math.max(IOS, Number((UA.match(/Version\/(\d+)/) || [])[1] || 0)) >= 26 ? 76 : 0;
  var kbTimer = 0;
  var typingIn = function () {
    var el = document.activeElement;
    return el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(file|button|submit|checkbox|radio|range|color)$/.test(el.type))) ? el : null;
  };
  function keyboard() {
    var vv = window.visualViewport, H = window.innerHeight;
    var vis = vv ? vv.height : H, top = vv ? vv.offsetTop : 0;
    var under = Math.max(0, H - vis - top);
    var el = typingIn();
    var open = under > 120 || Boolean(el && window.matchMedia && matchMedia('(pointer: coarse)').matches && vis < H * 0.75);
    var bar = open ? FLOAT_BAR : 0;
    var r = document.documentElement;
    r.classList.toggle('kb', open);
    r.style.setProperty('--kb', Math.round(open ? under + bar : 0) + 'px');
    r.style.setProperty('--vvh', Math.round(vis - bar) + 'px');
    r.style.setProperty('--vvt', Math.round(top) + 'px');
    if (open && el) {
      clearTimeout(kbTimer);
      // After the keyboard has finished sliding in: the box (and the buttons just under it) in view.
      kbTimer = setTimeout(function () {
        if (document.activeElement !== el) return;
        var seen = (window.visualViewport ? visualViewport.height : innerHeight) - FLOAT_BAR;
        var b = el.getBoundingClientRect(), next = el.nextElementSibling;
        var bottom = b.bottom;
        if (next && next.classList && next.classList.contains('acts')) bottom = Math.max(bottom, next.getBoundingClientRect().bottom);
        var box = el.closest('.sheet .in');
        var by = b.top < 8 ? b.top - 12 : bottom > seen - 8 ? Math.min(bottom - (seen - 12), b.top - 12) : 0;
        if (!by) return;
        if (box) box.scrollTop += by; else window.scrollBy({ top: by, behavior: 'smooth' });
      }, 320);
    }
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', keyboard); visualViewport.addEventListener('scroll', keyboard); }
  window.addEventListener('resize', keyboard);
  document.addEventListener('focusin', keyboard);
  document.addEventListener('focusout', function () { setTimeout(keyboard, 60); });
  keyboard();

/*CENTER*/
  draw();
  drawBar();
  refresh();
  loadWriters();
  setInterval(function () { if (!document.hidden) refresh(); }, 15000);
  setInterval(function () { if (!document.hidden && on() && STEPS[S.step] === 'maker') loadMakers(); }, 8000);
})();
`;

/** The whole page: everything in one response, no other file to fetch. `center`: the other tabs (lib/simpleCenter.ts). */
export function liteMakePage(center: { css: string; js: string } = { css: '', js: '' }): string {
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">' +
    '<meta name="theme-color" content="#0d0c0b"><meta name="apple-mobile-web-app-capable" content="yes">' +
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Simple">' +
    '<link rel="apple-touch-icon" href="/apple-icon.png"><title>Simple</title>' +
    '<style>' + LITE_CSS + center.css + '</style></head><body>' +
    '<div class="wrap"><header class="bar" id="bar" aria-label="AI machine"><span class="st">AI machine…</span></header>' +
    '<nav class="tabs" id="tabs" aria-label="Sections"></nav><nav class="dots" id="dots" aria-label="Make, step by step"></nav><main id="pane"></main></div>' +
    '<div class="nav"><div class="in"><button class="btn back" id="back"></button><span class="grow"></span><button class="btn p next" id="next"></button></div></div>' +
    '<noscript><p style="padding:16px">This page needs JavaScript.</p></noscript>' +
    '<script>' + LITE_JS.replace('/*CENTER*/', () => center.js) + '</script></body></html>'
  );
}
