import { drawFx, drawThing, hash, hx, LIFT, RES, TAU, type Fx, type ThingKey } from './engine.js';

/**
 * Orbit 0.6's home scene: the rooms stand on a ring in a dark void, the AI machine (the GPU box,
 * with the writer's small box beside it) in the middle. Swipe or flick to turn the ring, tap an
 * object to bring it to the front, tap the front one to open it. Drawn with the sprite-stack
 * engine into a buffer at CSS-pixel size, then scaled up without smoothing.
 */
export type MachineLook = 'off' | 'starting' | 'on';

export interface RingRoom {
  k: ThingKey;
  /** Colour of the light pool under it. */
  col: string;
  /** Animation frames (the projector's reels). */
  frames?: number;
}

export interface RingOptions {
  rooms: RingRoom[];
  /** Space kept clear at the top and bottom of the stage (CSS px): the header, the name and buttons. */
  insets: () => { top: number; bottom: number };
  /** Objects sway and the GPU box hums only when this is false. */
  still: () => boolean;
  /** The front room changed (by turning). */
  onFront: (i: number) => void;
  /** The front room was tapped. */
  onOpen: (i: number) => void;
  /** The GPU box (or the writer's box) was tapped. */
  onMachine: () => void;
}

interface Hit {
  k: number | 'gpu';
  x: number;
  y: number;
  r: number;
}

interface Drag {
  x: number;
  t0: number;
  s0: number;
  moved: boolean;
  lx: number;
  lt: number;
  vx: number;
  id: number;
}

const STARS = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 1, 1), y: hash(i, 2, 1) * 0.7, p: hash(i, 3, 1) * 6, b: hash(i, 4, 1) }));
const MOTES = Array.from({ length: 26 }, (_, i) => ({ x: hash(i, 5, 1), y: hash(i, 6, 1), v: 0.00002 + hash(i, 7, 1) * 0.00004, c: i % 3 }));
const MOTE_COLOURS = ['rgba(255,62,165,.5)', 'rgba(45,226,230,.5)', 'rgba(255,210,63,.45)'];

export class RingStage {
  private ctx: CanvasRenderingContext2D;
  private buf = document.createElement('canvas');
  private bg: CanvasRenderingContext2D;
  private W = 0;
  private theta = 0;
  private target = 0;
  private drag: Drag | null = null;
  private hits: Hit[] = [];
  private raf = 0;
  private last = 0;
  private front = 0;
  private machine: MachineLook = 'off';
  /** How long drawing a frame takes (smoothed, ms); a slow device switches to lite. */
  private cost = 0;
  private slowSince = 0;
  /** Lite: no sway or drifting specks, so objects come from the picture store instead of being redrawn. */
  private lite = false;
  private readonly step: number;
  private readonly ro: ResizeObserver;

  constructor(
    private host: HTMLElement,
    private canvas: HTMLCanvasElement,
    private opts: RingOptions,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.bg = this.buf.getContext('2d')!;
    this.step = TAU / opts.rooms.length;
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(host);
    this.fit();
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.cancel);
  }

  /** Draw every frame (only while home is on screen). */
  start() {
    if (this.raf) return;
    this.last = 0;
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      const t0 = performance.now();
      this.frame(t);
      this.measure(performance.now() - t0);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy() {
    this.stop();
    this.ro.disconnect();
    this.host.removeEventListener('pointerdown', this.down);
    this.host.removeEventListener('pointermove', this.move);
    this.host.removeEventListener('pointerup', this.up);
    this.host.removeEventListener('pointercancel', this.cancel);
  }

  /** True once the device has been found too slow for the full scene. */
  isLite() {
    return this.lite;
  }

  private measure(ms: number) {
    if (this.lite) return;
    this.cost = this.cost ? this.cost * 0.9 + ms * 0.1 : ms;
    // A second and a half of frames that each take more than 20 ms: drop the sway and the specks for good.
    const now = performance.now();
    if (this.cost <= 20) this.slowSince = 0;
    else if (!this.slowSince) this.slowSince = now;
    if (this.slowSince && now - this.slowSince > 1500) {
      this.lite = true;
      this.host.dataset.lite = 'true';
    }
  }

  setMachine(look: MachineLook) {
    this.machine = look;
  }

  /** Turn by whole rooms: +1 brings the next room to the front. */
  turn(dn: number) {
    this.target = Math.round(this.target / this.step) * this.step - dn * this.step;
    this.report();
  }

  /** Bring room i to the front the short way round. */
  goTo(i: number) {
    const n = this.opts.rooms.length;
    this.turn((((i - this.index()) % n) + n + Math.floor(n / 2)) % n - Math.floor(n / 2));
  }

  index() {
    const n = this.opts.rooms.length;
    return ((Math.round(-this.target / this.step) % n) + n) % n;
  }

  private report() {
    const i = this.index();
    if (i === this.front) return;
    this.front = i;
    this.opts.onFront(i);
  }

  private fit() {
    const r = this.host.getBoundingClientRect();
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.W = r.width;
    this.canvas.width = Math.max(1, Math.round(r.width * d));
    this.canvas.height = Math.max(1, Math.round(r.height * d));
    this.buf.width = Math.max(1, Math.ceil(r.width));
    this.buf.height = Math.max(1, Math.ceil(r.height));
    if (!this.raf) this.frame(performance.now());
  }

  private frame(t: number) {
    const { bg, buf, ctx, opts } = this;
    const bw = buf.width;
    const bh = buf.height;
    if (bw < 2 || bh < 2) return;
    const still = opts.still();
    const sway = !still && !this.lite;
    const k = this.canvas.width / this.W;
    const dt = this.last ? Math.min(64, t - this.last) : 16;
    this.last = t;
    if (!this.drag) this.theta += (this.target - this.theta) * (still ? 1 : 1 - Math.exp(-dt / 150));
    bg.clearRect(0, 0, bw, bh);

    for (const s of STARS) {
      const a = (0.25 + 0.6 * (still ? 0.6 : 0.5 + 0.5 * Math.sin(t / (700 + s.b * 900) + s.p))) * s.b;
      bg.fillStyle = s.b > 0.85 ? `rgba(255,220,250,${a})` : `rgba(170,160,255,${a})`;
      const z = s.b > 0.9 ? 2 : 1;
      bg.fillRect(Math.floor(s.x * bw), Math.floor(s.y * bh), z, z);
    }

    // Layout: the ring sits between the header and the name + buttons, and shrinks on short screens.
    const { top, bottom } = opts.insets();
    const avail = Math.max(120, bh - top - bottom);
    const nar = bw < 460;
    const base = Math.max(0.9, Math.min(2.5, nar ? bw / 224 : bw / 280, avail / 118));
    const cx = bw / 2;
    const R = Math.min(bw * (nar ? 0.37 : 0.4), avail * 1.5, base * 120);
    const ry = R * (nar ? 0.36 : 0.28);
    // Centre the ring plus the height of its objects in the free space (a little below middle),
    // but never lower than the controls allow.
    const objH = base * 58;
    const lowest = bh - bottom - ry - base * 4;
    const cy = Math.min(lowest, top + objH + ry + Math.max(0, (avail - objH - 2 * ry) * 0.58));

    for (let i = 0; i < 120; i += 2) {
      const a = (i / 120) * TAU;
      const c = Math.cos(a);
      bg.fillStyle = `rgba(120,96,255,${0.18 + (0.3 * (c + 1)) / 2})`;
      bg.fillRect(Math.round(cx + R * Math.sin(a)), Math.round(cy + ry * c), 1, 1);
    }

    const rooms = opts.rooms;
    const items = rooms
      .map((r, i) => {
        const a = this.theta + i * this.step;
        return { i, r, c: Math.cos(a), a, x: cx + R * Math.sin(a), y: cy + ry * Math.cos(a) };
      })
      .sort((a, b) => a.c - b.c);
    const fx: Fx[] = [];
    const pools: { x: number; y: number; r: number; c: number[]; a: number }[] = [];
    const hits: Hit[] = [];
    const on = this.machine === 'on';
    const lit = on || (this.machine === 'starting' && Math.floor(t / 450) % 2 === 0);
    const fr = on ? 1 + (Math.floor(t / 70) % 4) : lit ? 1 : 0;
    const gs = base * 1.05;
    const gpuAng = -0.62 + (sway ? Math.sin(t / 2600) * 0.12 : 0);

    const drawGpu = () => {
      const U = gs * RES;
      const wy = cy - ry * 0.32;
      const wx = cx + U * 13;
      pools.push({ x: wx, y: wy, r: 9 * U, c: lit ? [255, 62, 165] : [60, 48, 120], a: 0.5 });
      drawThing(bg, 'writer', fr, wx, wy, gs * 0.62, gpuAng + 0.3, 0, fx, t);
      const gy = cy - ry * 0.12;
      pools.push({ x: cx, y: gy, r: 13 * U, c: lit ? [45, 226, 230] : [70, 56, 140], a: lit ? 0.7 : 0.4 });
      drawThing(bg, 'gpu', fr, cx - U * 2, gy, gs, gpuAng, 0, fx, t);
      hits.push({ k: 'gpu', x: cx, y: gy - 14 * U, r: 15 * U }, { k: 'gpu', x: wx, y: wy - 4 * U, r: 8 * U });
    };

    let done = false;
    for (const o of items) {
      if (!done && o.c > -0.05) {
        drawGpu();
        done = true;
      }
      const dep = (o.c + 1) / 2;
      const s = base * (nar ? 0.5 + 0.68 * dep : 0.62 + 0.5 * dep);
      const fog = (1 - dep) * 0.55;
      const ang = -o.a + (sway ? Math.sin(t / 1700 + o.i) * 0.26 : 0);
      const f = o.r.frames && !still ? Math.floor(t / 120) % o.r.frames : 0;
      pools.push({ x: o.x, y: o.y, r: 13 * RES * s, c: hx(o.r.col), a: 0.15 + 0.45 * dep });
      const v = drawThing(bg, o.r.k, f, o.x, o.y, s, ang, fog, fx, t);
      hits.push({ k: o.i, x: o.x, y: o.y - v.top * s * LIFT * 0.45, r: s * 15 * RES });
    }
    if (!done) drawGpu();
    this.hits = hits;

    if (sway)
      for (const m of MOTES) {
        const y = (((m.y - t * m.v) % 1) + 1) % 1;
        const x = m.x + Math.sin(t / 3000 + m.y * 9) * 0.01;
        bg.fillStyle = MOTE_COLOURS[m.c];
        bg.fillRect(Math.floor(x * bw), Math.floor(y * bh), 2, 2);
      }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const p of pools) {
      ctx.save();
      ctx.translate(p.x * k, p.y * k);
      ctx.scale(1, 0.42);
      const r = p.r * k;
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${p.a * 0.5})`);
      gr.addColorStop(1, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},0)`);
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, bw * k, bh * k);
    drawFx(ctx, fx, k);
  }

  // ---------------------------------------------------------------- touch
  private down = (e: PointerEvent) => {
    if (e.button > 0 || (e.target as Element).closest('button, a, [role="dialog"]')) return;
    this.drag = { x: e.clientX, t0: this.theta, s0: Math.round(this.theta / this.step) * this.step, moved: false, lx: e.clientX, lt: performance.now(), vx: 0, id: e.pointerId };
  };

  private move = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      try {
        this.host.setPointerCapture(e.pointerId);
      } catch {
        /* already gone */
      }
    }
    const now = performance.now();
    const dtm = now - d.lt;
    if (dtm > 0) {
      d.vx = d.vx * 0.6 + (0.4 * (e.clientX - d.lx)) / dtm;
      d.lx = e.clientX;
      d.lt = now;
    }
    // About 40% of the stage's width turns the ring by one room.
    if (d.moved) {
      this.theta = d.t0 + (dx / (this.W * 0.4)) * this.step;
      this.target = this.theta;
      this.report();
    }
  };

  private up = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    if (!d.moved) {
      const r = this.host.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      // Front-most first: the list was drawn back to front.
      const h = this.hits
        .slice()
        .reverse()
        .find((h) => Math.hypot(h.x - px, h.y - py) < h.r);
      this.target = Math.round(this.target / this.step) * this.step;
      if (!h) return;
      if (h.k === 'gpu') this.opts.onMachine();
      else if (h.k === this.index()) this.opts.onOpen(h.k);
      else this.goTo(h.k);
      return;
    }
    let target = Math.round(this.theta / this.step) * this.step;
    // A quick flick that did not reach halfway still moves one room (if the finger was still moving).
    if (target === d.s0 && performance.now() - d.lt < 100 && Math.abs(d.vx) > 0.3) target = d.s0 + Math.sign(d.vx) * this.step;
    this.target = target;
    this.report();
  };

  private cancel = () => {
    if (!this.drag) return;
    this.drag = null;
    this.target = Math.round(this.theta / this.step) * this.step;
    this.report();
  };
}
