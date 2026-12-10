// Our AI machine as Open Studio's local engine.
//
// Upstream, `window.localAI` is the desktop app's bridge to engines on the same computer (sd.cpp,
// Wan2GP). On our site there is no desktop app: the same surface talks to your AI machine instead,
// the one Orbit and Simple use. The site turns it on and off (/api/ai, with the GPU you pick), and
// hands out a short-lived address and key (/api/ai/token) that the browser uses to send picture
// and video jobs straight to the machine. Everything is same-origin: the page lives behind the
// site's login at /open/.

const SIZE_OF = { '1:1': 'square', '4:3': 'landscape', '16:9': 'landscape', '21:9': 'landscape', '3:4': 'portrait', '9:16': 'portrait' };

/** The makers this studio offers before the machine has said what it has (the machine's own list wins once it is on). */
export const DEFAULT_MAKERS = [
    { id: 'qwen', kind: 'image', name: 'Qwen', blurb: 'All-rounder, great with text in pictures.', builtIn: true },
    { id: 'qwen-real', kind: 'image', name: 'Qwen Real', blurb: 'Photoreal people and places.' },
    { id: 'anime', kind: 'image', name: 'Anime', blurb: 'Anime and illustration.' },
    { id: 'krea-real', kind: 'image', name: 'Krea Real', blurb: 'Krea 2 photoreal, fast.' },
    { id: 'ltx', kind: 'video', name: 'LTX', blurb: 'Video with sound.', builtIn: true },
    { id: 'h3-max', kind: 'video', name: 'H3 Max', blurb: 'Best motion, with sound.' },
];

export class MachineError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

async function site(path, init = {}) {
    let res;
    try {
        res = await fetch(path, {
            ...init,
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'content-type': 'application/json', ...(init.headers || {}) },
        });
    } catch {
        throw new MachineError('Could not reach the site. Check your connection and try again.');
    }
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) {
        location.href = '/login';
        throw new MachineError('Please sign in again.', 401);
    }
    if (!res.ok) throw new MachineError(typeof body.error === 'string' ? body.error : `The site answered ${res.status}.`, res.status);
    return body;
}

/** Talks to the site (status, turn on/off, the GPU list) and to the machine (makers, jobs). */
export class OrbitMachine {
    constructor() {
        this.grant = null;
        this.listeners = new Set();
        this.statusListeners = new Set();
        this.last = null;
        this.current = null; // { id, cancelled }
    }

    // ---- the machine itself (through the site)

    async status() {
        const s = await site('/api/ai');
        this.last = s;
        this.statusListeners.forEach((fn) => fn(s));
        return s;
    }

    onStatus(fn) {
        this.statusListeners.add(fn);
        if (this.last) fn(this.last);
        return () => this.statusListeners.delete(fn);
    }

    /** The GPU list for Turn on, as Orbit's chooser reads it; null when there is nothing to choose. */
    async gpuOptions() {
        try {
            const body = await site('/api/ai/gpus?machine=ai');
            const options = Array.isArray(body.options) ? body.options : [];
            const providers = Array.isArray(body.providers) && body.providers.length > 1 ? body.providers : [];
            if (!options.length && !providers.length) return null;
            return { options, recommended: body.recommended ?? null, providers, fallback: body.default ?? null };
        } catch {
            return null;
        }
    }

    async power(action, choice = {}) {
        const s = await site('/api/ai', { method: 'POST', body: JSON.stringify({ action, ...choice }) });
        this.last = s;
        this.grant = null;
        this.statusListeners.forEach((fn) => fn(s));
        return s;
    }

    // ---- the machine's own address (a short-lived key from the site)

    async access(force = false) {
        if (!force && this.grant && this.grant.expires - Date.now() > 120_000) return this.grant;
        const r = await site('/api/ai/token', { method: 'POST', body: '{}' });
        this.grant = r.url && r.token ? { url: r.url, token: r.token, expires: Date.now() + (r.expiresIn || 600) * 1000 } : null;
        return this.grant;
    }

    async call(path, init = {}, retry = true) {
        const g = await this.access();
        if (!g) throw new MachineError('Your AI machine is off. Tap “AI machine” at the top to turn it on.', 503);
        let res;
        try {
            res = await fetch(`${g.url}${path}`, {
                ...init,
                headers: { 'content-type': 'application/json', ...(init.headers || {}), authorization: `Bearer ${g.token}` },
            });
        } catch {
            throw new MachineError('Could not reach your AI machine. It may be starting or just turned itself off.');
        }
        if (res.status === 401 && retry) {
            await this.access(true);
            return this.call(path, init, false);
        }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
            const msg = typeof body.error === 'string' ? body.error : body.error?.message;
            throw new MachineError(msg || `The AI machine answered ${res.status}.`, res.status);
        }
        return body;
    }

    absolute(url) {
        if (!url || /^https?:/.test(url) || !this.grant) return url;
        return this.grant.url + url;
    }

    async makers() {
        const { makers } = await this.call('/_orbit/studio/makers');
        if (!Array.isArray(makers)) throw new MachineError('The AI machine sent an unexpected answer. Try again in a moment.');
        return makers;
    }

    // ---- jobs

    onProgress(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    emit(event) {
        this.listeners.forEach((fn) => {
            try {
                fn(event);
            } catch (err) {
                console.error(err);
            }
        });
    }

    /**
     * Make one picture or video on the machine and wait for it.
     * params: { maker, kind: 'image' | 'video', prompt, aspect_ratio?, image? (data URL), seconds? }
     * Resolves with { url, mediaType }.
     */
    async generate(params) {
        const s = await this.status();
        if (s.state !== 'on') {
            throw new MachineError(
                s.state === 'starting' || s.state === 'downloading'
                    ? 'Your AI machine is still starting. It is ready in a few minutes.'
                    : 'Your AI machine is off. Tap “AI machine” at the top to turn it on.',
                503,
            );
        }
        const req = {
            kind: params.kind,
            maker: params.maker,
            prompt: String(params.prompt || '').slice(0, 2000),
            size: SIZE_OF[params.aspect_ratio] || (params.kind === 'video' ? 'landscape' : 'square'),
        };
        if (params.image) req.image = params.image;
        if (params.seconds) req.seconds = params.seconds;
        this.emit({ status: 'starting', progress: 0, message: 'Sending to your AI machine…' });
        let job = await this.call('/_orbit/studio/jobs', { method: 'POST', body: JSON.stringify(req) });
        const mine = { id: job.id, cancelled: false };
        this.current = mine;
        try {
            for (;;) {
                if (mine.cancelled) throw new MachineError('Generation cancelled');
                if (job.status === 'done') {
                    const url = this.absolute(job.item?.url);
                    if (!url) throw new MachineError('The AI machine finished but sent no file.');
                    this.emit({ status: 'done', progress: 1, message: 'Done' });
                    return { url, mediaType: job.kind === 'video' ? 'video' : 'image' };
                }
                if (job.status === 'error') throw new MachineError(job.error || 'The AI machine could not make it.');
                if (job.status === 'stopped') throw new MachineError('Generation cancelled');
                const waiting = job.status === 'queued' && job.position > 0;
                this.emit({
                    status: waiting ? 'queued' : 'generating',
                    progress: Math.max(0, Math.min(1, job.progress || 0)),
                    message: waiting ? `Waiting · ${job.position} ahead` : job.etaSeconds ? `${Math.round((job.progress || 0) * 100)}% · about ${Math.max(1, Math.round(job.etaSeconds / 60))} min` : undefined,
                });
                await new Promise((r) => setTimeout(r, 2000));
                job = await this.call(`/_orbit/studio/jobs/${encodeURIComponent(job.id)}`);
            }
        } finally {
            if (this.current === mine) this.current = null;
        }
    }

    cancelGeneration() {
        const mine = this.current;
        if (!mine) return;
        mine.cancelled = true;
        this.call(`/_orbit/studio/jobs/${encodeURIComponent(mine.id)}/cancel`, { method: 'POST', body: '{}' }).catch(() => {});
    }
}

export const machine = new OrbitMachine();

/** A start frame for a video: kept in the page as a data URL (at most 1536 px, JPEG) and sent with the job. */
export function fileToDataUrl(file, max = 1536) {
    return new Promise((resolve, reject) => {
        const fail = () => reject(new MachineError('Could not read that picture.'));
        const src = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(src);
            const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return fail();
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        img.onerror = () => {
            URL.revokeObjectURL(src);
            fail();
        };
        img.src = src;
    });
}
