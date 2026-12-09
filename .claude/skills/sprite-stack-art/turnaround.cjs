// Turnaround check: renders every object from the front, two three-quarter views and the back.
// Usage (from this folder): node turnaround.cjs [out.png] [make,movies,...,gpu:1,writer:1]
// Uses the pre-installed Playwright/Chromium; the engine needs no page markup.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || 'turnaround.png';
  const keys = (process.argv[3] || 'make,movies,draw,gallery,store,computers,settings,gpu:0,gpu:2,writer:2').split(',');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><html><body style="margin:0;background:#120b2e"><script>' + fs.readFileSync(path.join(__dirname, 'reference-engine.js'), 'utf8') + '</script></body></html>');
  await p.evaluate((keys) => {
    for (const kk of keys) {
      const [k, f] = kk.split(':');
      for (const ang of [0, -0.6, 0.7, Math.PI]) {
        const c = document.createElement('canvas'); c.width = 300; c.height = 260;
        c.style.cssText = 'width:300px;height:260px;image-rendering:pixelated;display:inline-block';
        document.body.appendChild(c);
        const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
        const O = window.__orbit, v = O.getV(k, +f || 0), s = Math.min(225 / (v.top * 0.85 + v.rad * 2 * 0.55), 270 / (v.rad * 2));
        const fx = []; O.drawThing(g, k, +f || 0, 150, 250 - v.rad * 0.55 * s, s, ang, 0, fx, 0, false); O.drawFx(g, fx, 1);
      }
    }
  }, keys);
  await p.screenshot({ path: out, fullPage: true });
  console.log(errs.length ? 'errors: ' + errs.join('; ') : 'no errors', '->', out);
  await b.close();
})();
