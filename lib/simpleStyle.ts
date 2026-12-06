/**
 * Simple's Style tab: the Style Changer (Orbit's Style app) as plain HTML. Your product video (sent
 * from the phone, filmed now, or from your gallery), a look (ready-made tiles and your saved ones from
 * /api/styles, your words, or a photo's look read by /api/styles), then Wan VACE restyles it on the AI
 * machine at its best quality. Added after the other tabs (lib/simpleCenter.ts) in the same script.
 *
 * Written without backticks or "${" so it sits inside the page's strings as is.
 */

/** The words each job is written with: the same as lib/styleChanger.ts composeStylePrompt (tested). */
export const STYLE_COMPOSE_JS = String.raw`
  function styClean(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function styPrompt(o) {
    var p = styClean(o.product, 120);
    var lead = p ? 'A product video of ' + p + '. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.' : 'A product video. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.';
    var parts = [styClean(o.look, 600), styClean(o.words, 600), styClean(o.fromPhoto, 600)].filter(Boolean);
    if (!parts.length) return '';
    return (lead + ' Restyle the whole video as ' + parts.join('; ') + '. Smooth, steady motion, polished advert quality.').slice(0, 2000);
  }
`;

export const STYLE_CSS = String.raw`
.sty{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 14px}
@media (min-width:600px){.sty{grid-template-columns:repeat(3,minmax(0,1fr))}}
.styt{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:84px;padding:10px;border:2px solid transparent;border-radius:14px;text-align:left;color:#fff;box-shadow:inset 0 -44px 36px -16px rgba(0,0,0,.55);min-width:0}
.styt b{font-size:15px;line-height:1.2;text-shadow:0 1px 2px rgba(0,0,0,.5);overflow-wrap:anywhere}
.styt small{font-size:12px;opacity:.9;text-shadow:0 1px 2px rgba(0,0,0,.5);overflow-wrap:anywhere}
.styt[aria-checked=true]{border-color:var(--accent)}
.styt[aria-checked=true]::after{content:'✓';position:absolute;right:8px;top:8px;width:24px;height:24px;border-radius:50%;background:var(--accent);color:#111;font:700 14px/24px var(--ui);text-align:center}
.syeng{display:grid;gap:8px;margin:6px 0 12px}
.syeng button{display:grid;gap:2px;min-height:44px;padding:12px;text-align:left;border:2px solid var(--line);border-radius:14px;background:var(--panel,#1a1a1a);color:inherit}
.syeng button[aria-checked=true]{border-color:var(--accent)}
.syeng small{font-size:12px;opacity:.8;overflow-wrap:anywhere}
.styw{position:relative;min-width:0}
.styw .x{position:absolute;top:-6px;right:-6px;width:30px;height:30px;border-radius:50%;border:1px solid var(--line);background:#111;font-size:18px;line-height:1;padding:0;z-index:1}
.styp{display:grid;grid-template-columns:88px minmax(0,1fr);gap:10px;align-items:start}
.styp img{width:88px;height:88px;object-fit:cover;border-radius:12px}
.styp textarea{min-height:96px}
.stys{display:flex;gap:8px;flex-wrap:wrap}.stys input{flex:1 1 12em;min-width:0}
`;

export const STYLE_JS =
  STYLE_COMPOSE_JS +
  String.raw`
  // ---- Style: the Style Changer, a product video in a new look
  TABS.splice(1, 0, ['style', 'Style']);
  if ((location.hash || '').slice(1) === 'style') S.tab = 'style';
  S.sty = { presets: null, saved: [], canSave: true, pick: '', words: '', product: '', photo: null, video: null, jobs: [], name: '', busy: '', err: '', items: null, engine: 'vace' };
  function styLoad() {
    if (S.sty.presets) return;
    api('/api/styles').then(function (r) { S.sty.presets = r.presets || []; S.sty.saved = r.saved || []; S.sty.canSave = r.configured !== false; if (S.tab === 'style' && !typing()) draw(); }).catch(function (err) { S.sty.presets = []; S.sty.err = err.message; if (S.tab === 'style') draw(); });
  }
  function styAll() { return (S.sty.presets || []).concat(S.sty.saved || []); }
  function styPicked() { var id = S.sty.pick; return styAll().filter(function (s) { return s.id === id; })[0] || null; }
  function styNow() { var p = styPicked(); return styPrompt({ product: S.sty.product, look: p ? p.prompt : '', words: S.sty.words, fromPhoto: S.sty.photo ? S.sty.photo.look : '' }); }
  function styTile(s, mine) {
    var t = '<button class="styt" role="radio" data-sty="' + esc(s.id) + '" aria-checked="' + (S.sty.pick === s.id) + '" style="background:linear-gradient(140deg,' + esc(s.colors[0]) + ',' + esc(s.colors[1]) + ')"><b>' + esc(s.name) + '</b>' + (s.blurb ? '<small>' + esc(s.blurb) + '</small>' : '') + '</button>';
    return mine ? '<div class="styw">' + t + '<button class="x" data-stydel="' + esc(s.id) + '" aria-label="Remove ' + esc(s.name) + '">×</button></div>' : t;
  }
  function stylePane() {
    var y = S.sty, p = styPicked();
    var vid = y.video ? '<div class="row"><span class="chip" aria-pressed="true">' + esc(y.video.name) + '</span><button class="btn s" data-do="styrmv">Remove</button></div>'
      : !on() ? '<p class="note">Adding a video sends it to your AI machine: turn it on first (the button at the top).</p>'
      : '<div class="row"><label class="btn s a pick">' + (y.busy === 'video' ? 'Sending…' : 'Add a video') + '<input type="file" accept="video/*" id="styfile" class="hide"></label><label class="btn s a pick">Film it now<input type="file" accept="video/*" capture="environment" id="stycam" class="hide"></label><button class="btn s" data-do="stygal">From your gallery</button></div>' +
        (y.items ? (y.items.length ? '<p class="kick">Your videos</p>' + tiles(y.items, 'data-styvid') : '<p class="note">No videos in your gallery yet.</p>') : '');
    var photo = y.photo ? '<div class="styp"><img src="' + esc(y.photo.src) + '" alt="The photo whose look is copied"><div><textarea id="stylook" aria-label="The photo’s look in words">' + esc(y.photo.look) + '</textarea><div class="acts"><button class="btn s" data-do="styrmp">Remove the photo</button></div></div></div>'
      : '<label class="btn s a pick">' + (y.busy === 'photo' ? 'Reading its look…' : 'Pick a photo') + '<input type="file" accept="image/*" id="styphoto" class="hide"></label>';
    var jobs = y.jobs.map(function (j) {
      if (j.status === 'done' && j.item) return '<div class="out">' + media(j.item, true) + '<p class="note">Done. It’s in your gallery too.</p></div>';
      if (j.status === 'error') return '<p class="note bad">' + esc(j.error || 'It did not work.') + '</p>';
      if (j.status === 'stopped') return '<p class="note">Stopped.</p>';
      var where = j.position ? (j.position === 1 ? 'Next in line' : nth(j.position) + ' in line') : j.status === 'running' ? 'Restyling…' : 'Waiting…';
      return '<div class="scene"><p class="note">' + esc(where) + (j.etaSeconds ? ' · about ' + Math.max(1, Math.round(j.etaSeconds / 60)) + ' min' : '') + '</p><div class="prog"><span style="width:' + (j.progress || 0) + '%"></span></div><div class="acts"><button class="btn s" data-stystop="' + esc(j.id) + '">Stop</button></div></div>';
    }).join('');
    var om = y.engine === 'omniweaving', m = (S.makers || []).filter(function (x) { return x.id === y.engine; })[0];
    var listed = ((S.status && S.status.picks && S.status.picks.first) || []).indexOf('omniweaving') >= 0;
    var eng = '<label class="f">Which restyler</label><div class="syeng" role="radiogroup" aria-label="Which restyler"><button type="button" role="radio" aria-checked="' + !om + '" data-syeng="vace"><b>Best look (recommended)</b><small>Keeps every shape of your product. Tried and tested.</small></button><button type="button" role="radio" aria-checked="' + om + '" data-syeng="omniweaving"><b>OmniWeaving (optional, experimental)</b><small>About 75 GB, never run here yet, slower. Not licensed in the EU, UK or South Korea.</small></button></div>';
    var load = om && !on() ? '<p class="note">' + (listed ? 'OmniWeaving will download the next time your AI machine starts. Nothing is running or billed now.' : 'Put OmniWeaving on the download list now. The 75 GB comes down when you next turn the machine on; nothing is started or billed by this.') + '</p><div class="acts"><button class="btn a" data-do="stylist"' + (y.busy === 'list' ? ' disabled' : '') + '>' + (listed ? 'Take it off the list' : 'Download it at next start') + '</button></div>' :
      om && on() && !m ? '<p class="note">OmniWeaving arrives on your AI machine the next time it restarts.</p>' :
      om && on() && !m.installed && m.needsToken ? '<p class="note">OmniWeaving needs a Hugging Face token on the AI machine that has accepted the FLUX.1 Redux licence.</p>' :
      on() && m && !m.installed ? '<p class="note">' + (m.wanted ? 'Getting the video restyler ready: ' + (m.percent || 0) + '%.' : 'The video restyler isn’t on your AI machine yet (a one-time download).') + '</p>' + (m.wanted ? '' : '<div class="acts"><button class="btn a" data-do="styload">Get it ready</button></div>') : '';
    var look = [p ? p.name : '', y.words.trim() ? 'your words' : '', y.photo ? 'a photo’s look' : ''].filter(Boolean).join(' + ');
    return '<p class="kick">Product videos</p><h1>Style Changer</h1><p class="dek">Your product video, in a new look. The product keeps its shape; everything around it takes the style you pick.</p>' +
      '<p class="kick">1 · Your video</p>' + vid + '<label class="f" for="styprod">What’s the product?</label><input type="text" id="styprod" maxlength="120" value="' + esc(y.product) + '" placeholder="e.g. a white sneaker, a perfume bottle"><p class="note">Naming it helps the product keep its shape, logo and colours. The first 5 seconds of the video are used.</p>' +
      '<p class="kick">2 · The look</p>' + (y.saved.length ? '<label class="f">Your styles</label><div class="sty" role="radiogroup" aria-label="Your styles">' + y.saved.map(function (s) { return styTile(s, true); }).join('') + '</div>' : '') +
      '<label class="f">Ready-made looks</label>' + (y.presets ? '<div class="sty" role="radiogroup" aria-label="Ready-made looks">' + y.presets.map(function (s) { return styTile(s, false); }).join('') + '</div>' : '<p class="note">Loading…</p>') +
      '<label class="f" for="stywords">In your words</label><textarea id="stywords" maxlength="600" placeholder="e.g. on a marble counter, morning sun, steam rising">' + esc(y.words) + '</textarea>' +
      '<label class="f">Copy a photo’s look</label>' + photo +
      (y.canSave ? '<label class="f" for="styname">Save this look</label><div class="stys"><input type="text" id="styname" maxlength="40" value="' + esc(y.name) + '" placeholder="Name this look"><button class="btn a" data-do="stysave">Save to my styles</button></div>' : '') +
      '<p class="kick">3 · Make it</p>' + eng + '<ul class="sum"><li><span>Video</span><span>' + esc(y.video ? y.video.name : 'none yet') + '</span></li><li><span>Product</span><span>' + esc(y.product.trim() || 'not named') + '</span></li><li><span>Look</span><span>' + esc(look || 'none yet') + '</span></li></ul>' +
      '<p class="note">Best look: the machine takes extra care, so it takes a few minutes longer than a quick edit. It lands in your gallery.</p>' + load +
      '<div class="acts"><button class="btn p" data-do="stymake"' + (y.busy === 'make' || (om ? !m || !m.installed : m && !m.installed) ? ' disabled' : '') + '>' + (y.busy === 'make' ? 'Sending…' : 'Restyle my video') + '</button></div>' +
      (y.err ? '<p class="note bad" role="alert">' + esc(y.err) + '</p>' : '') + jobs;
  }
  function styBusy(what, p) {
    S.sty.busy = what; S.sty.err = ''; draw();
    return p.catch(function (err) { S.sty.err = err instanceof TypeError ? 'Could not reach your AI machine.' : err.message; }).then(function () { S.sty.busy = ''; draw(); });
  }
  function stySend(file) {
    if (!file) return;
    if (!on()) { S.sty.err = 'Turn the AI machine on first: the video goes to it.'; return draw(); }
    styBusy('video', grant().then(function (g) {
      if (!g) throw new Error('Your AI machine is not on yet.');
      return fetch(g.url + '/_orbit/studio/uploads', { method: 'POST', headers: { 'content-type': file.type || 'application/octet-stream', authorization: 'Bearer ' + g.token }, body: file }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok || !b.id) throw new Error((b.error && (b.error.message || b.error)) || 'That video could not be sent.'); S.sty.video = { upload: b.id, name: file.name || 'your video' }; });
      });
    }));
  }
  function styPhoto(file) {
    if (!file) return;
    styBusy('photo', shrink(file, 1024).then(function (src) {
      return api('/api/styles', { method: 'POST', body: { action: 'look', image: src } }).then(function (r) { S.sty.photo = { src: src, look: r.look || '' }; });
    }));
  }
  function stySave(list) {
    return api('/api/styles', { method: 'POST', body: { action: 'save', saved: list } }).then(function (r) { S.sty.saved = r.saved || []; });
  }
  function styKeep() {
    var y = S.sty, p = styPicked();
    var words = [p ? p.prompt : '', y.words.trim(), y.photo ? y.photo.look : ''].filter(Boolean).join('; ');
    if (!words) { y.err = 'Pick a look, write one, or copy a photo’s look first.'; return draw(); }
    var name = (y.name.trim() || (p && p.name) || 'My look').slice(0, 40);
    var id = 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    styBusy('save', stySave([{ id: id, name: name, prompt: words.slice(0, 600), colors: p ? p.colors : ['#3a3550', '#8b9cff'], at: Date.now() }].concat(y.saved)).then(function () { y.pick = id; y.words = ''; y.photo = null; y.name = ''; S.note = 'Saved “' + name + '” to your styles.'; }));
  }
  function styMake() {
    var y = S.sty, words = styNow();
    y.err = '';
    if (!on()) { y.err = 'Turn the AI machine on first (the button at the top).'; return draw(); }
    if (!y.video) { y.err = 'Add your product video first (step 1).'; return draw(); }
    if (!words) { y.err = 'Pick a look first (step 2): a tile, your words, or a photo’s look.'; return draw(); }
    var body = { kind: 'video', maker: y.engine, task: 'restyle', quality: 'best', prompt: words };
    if (y.video.item) body.videoItem = y.video.item; else body.videoUpload = y.video.upload;
    styBusy('make', machine('/_orbit/studio/jobs', { method: 'POST', body: body }).then(function (j) { y.jobs.unshift(j); styPoll(); }));
  }
  var styTimer = null;
  function styPoll() {
    clearTimeout(styTimer);
    var live = S.sty.jobs.filter(function (j) { return !final(j); });
    if (!live.length) return;
    styTimer = setTimeout(function () {
      Promise.all(live.map(function (j) { return machine('/_orbit/studio/jobs/' + encodeURIComponent(j.id)).then(function (n) { S.sty.jobs = S.sty.jobs.map(function (x) { return x.id === n.id ? n : x; }); }, function () {}); })).then(function () { if (S.tab === 'style' && !typing()) draw(); styPoll(); });
    }, 3000);
  }
  var drawCenter = draw;
  draw = function () {
    if (S.tab !== 'style') return drawCenter();
    $('#tabs').innerHTML = TABS.map(function (t) { return '<a href="#' + t[0] + '" data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + '</a>'; }).join('');
    $('#dots').classList.add('hide');
    $('.nav').classList.add('hide');
    $('#pane').innerHTML = '<section class="pane" data-testid="style">' + stylePane() + (S.note ? '<p class="note" role="status">' + esc(S.note) + '</p>' : '') + '</section>';
    styLoad();
  };
  document.addEventListener('click', function (e) {
    if (S.tab !== 'style') return;
    var t = e.target.closest('button');
    if (!t) return;
    var y = S.sty, d = t.getAttribute('data-do');
    if (t.hasAttribute('data-sty')) { var id = t.getAttribute('data-sty'); y.pick = y.pick === id ? '' : id; return draw(); }
    if (t.hasAttribute('data-stydel')) { var del = t.getAttribute('data-stydel'); if (y.pick === del) y.pick = ''; return styBusy('save', stySave(y.saved.filter(function (s) { return s.id !== del; }))); }
    if (t.hasAttribute('data-syeng')) { y.engine = t.getAttribute('data-syeng'); y.err = ''; return draw(); }
    if (t.hasAttribute('data-styvid')) { var it = (y.items || []).filter(function (x) { return x.id === t.getAttribute('data-styvid'); })[0]; if (it) { y.video = { item: it.id, name: (it.prompt || 'a gallery video').slice(0, 60) }; y.items = null; } return draw(); }
    if (t.hasAttribute('data-stystop')) { var sid = t.getAttribute('data-stystop'); return machine('/_orbit/studio/jobs/' + encodeURIComponent(sid) + '/cancel', { method: 'POST', body: {} }).then(function () { y.jobs = y.jobs.map(function (x) { return x.id === sid ? Object.assign({}, x, { status: 'stopped' }) : x; }); draw(); }).catch(function (err) { y.err = err.message; draw(); }); }
    if (d === 'styrmv') { y.video = null; return draw(); }
    if (d === 'styrmp') { y.photo = null; return draw(); }
    if (d === 'stygal') return styBusy('gal', machine('/_orbit/studio/items').then(function (r) { y.items = (r.items || []).filter(function (x) { return x.kind === 'video'; }).slice(0, 30); }));
    if (d === 'styload') return styBusy('load', machine('/_orbit/studio/makers/load', { method: 'POST', body: { id: S.sty.engine, first: true } }).then(function (r) { if (Array.isArray(r.makers)) S.makers = r.makers; }));
    if (d === 'stylist') { var fl = (S.status && S.status.picks && S.status.picks.first) || []; var nx = fl.indexOf('omniweaving') >= 0 ? fl.filter(function (x) { return x !== 'omniweaving'; }) : fl.concat('omniweaving'); return styBusy('list', api('/api/ai', { method: 'POST', body: { action: 'first', makers: nx } }).then(function (r) { S.status = r; })); }
    if (d === 'stysave') return styKeep();
    if (d === 'stymake') return styMake();
  });
  document.addEventListener('input', function (e) {
    var y = S.sty, id = e.target.id;
    if (id === 'styprod') y.product = e.target.value;
    if (id === 'stywords') y.words = e.target.value;
    if (id === 'stylook' && y.photo) y.photo.look = e.target.value;
    if (id === 'styname') y.name = e.target.value;
  });
  document.addEventListener('change', function (e) {
    var id = e.target.id, f = e.target.files && e.target.files[0];
    if (id === 'styfile' || id === 'stycam') { stySend(f); e.target.value = ''; }
    if (id === 'styphoto') { styPhoto(f); e.target.value = ''; }
  });
  // The restyler loading: its percent, every few seconds.
  setInterval(function () { var m = (S.makers || []).filter(function (x) { return x.id === S.sty.engine; })[0]; if (!document.hidden && S.tab === 'style' && on() && m && !m.installed && m.wanted && !typing()) loadMakers(); }, 6000);
  if (S.tab === 'style') draw();
`;
