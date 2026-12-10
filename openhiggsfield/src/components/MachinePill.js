// "AI machine" at the top of Open Studio: how your AI machine is, and the way to turn it on or off.
// Turn on asks first, like Orbit's GPU chooser (orbit/src/ui/GpuChooser.tsx): every GPU on GPU.ai
// with its memory and price per hour, cheapest first, and where to run it when Runpod is set up
// too. The last pick is remembered (the same keys Orbit uses, so a pick there shows here too).
import { machine } from '../lib/orbitMachine.js';

const KEY_GPU = 'orbit.gpu.ai';
const KEY_PROVIDER = 'orbit.provider.ai';
const KEY_SPEED = 'orbit.speed';

const money = (n) => `$${Number(n).toFixed(2)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const remembered = (k) => {
    try {
        return localStorage.getItem(k);
    } catch {
        return null;
    }
};
const remember = (k, v) => {
    try {
        if (v) localStorage.setItem(k, v);
    } catch {
        /* private mode */
    }
};

const LABEL = {
    unconfigured: 'Not set up',
    off: 'Off',
    starting: 'Starting…',
    downloading: 'Getting ready…',
    on: 'On',
    error: 'Needs a look',
};

/** A sheet over the page. Resolves with what was picked, or null when closed. */
function sheet(title, render) {
    return new Promise((resolve) => {
        const back = document.createElement('div');
        back.className = 'os-sheet-back';
        back.setAttribute('role', 'dialog');
        back.setAttribute('aria-modal', 'true');
        back.setAttribute('aria-label', title);
        const box = document.createElement('div');
        box.className = 'os-sheet';
        back.appendChild(box);
        const prevFocus = document.activeElement;
        const done = (v) => {
            document.removeEventListener('keydown', onKey, true);
            back.remove();
            prevFocus?.focus?.();
            resolve(v);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                done(null);
            }
        };
        document.addEventListener('keydown', onKey, true);
        back.addEventListener('click', (e) => {
            if (e.target === back) done(null);
        });
        render(box, done);
        document.body.appendChild(back);
        box.querySelector('button.os-primary, button')?.focus();
    });
}

/** Where and how to turn on: { provider?, gpu?, tier? }, null on cancel, {} when there is nothing to choose. */
async function choose() {
    const list = await machine.gpuOptions();
    if (!list) return {};
    let provider = null;
    if (list.providers.length > 1) {
        const last = remembered(KEY_PROVIDER);
        provider = await sheet('Where should your makers run?', (box, done) => {
            let pick = list.providers.find((p) => p.id === last)?.id || list.fallback || list.providers[0].id;
            const draw = () => {
                box.innerHTML = `
                    <h2 class="os-title">Where should your makers run?</h2>
                    <p class="os-note">One machine at a time. You pay by the hour while it is on; it turns itself off when it sits unused.</p>
                    <div class="os-list" role="radiogroup" aria-label="Where to run">
                        ${list.providers.map((p) => `
                            <button type="button" role="radio" aria-checked="${p.id === pick}" class="os-row" data-id="${esc(p.id)}">
                                <span class="os-row-name">${esc(p.label)}</span>
                                <span class="os-row-what">${esc(p.blurb)}${p.fromPrice != null ? ` · from ${money(p.fromPrice)}/h` : ''}</span>
                            </button>`).join('')}
                    </div>
                    <div class="os-foot">
                        <button type="button" class="os-ghost" data-act="cancel">Cancel</button>
                        <button type="button" class="os-primary" data-act="ok">Continue</button>
                    </div>`;
                box.querySelectorAll('.os-row').forEach((b) => (b.onclick = () => { pick = b.dataset.id; draw(); box.querySelector(`[data-id="${pick}"]`)?.focus(); }));
                box.querySelector('[data-act="cancel"]').onclick = () => done(null);
                box.querySelector('[data-act="ok"]').onclick = () => done(pick);
            };
            draw();
        });
        if (!provider) return null;
        remember(KEY_PROVIDER, provider);
    }

    if (provider === 'runpod') {
        const tiers = list.providers.find((p) => p.id === 'runpod')?.tiers || [];
        if (!tiers.length) return { provider };
        const last = remembered(KEY_SPEED);
        const tier = await sheet('How fast?', (box, done) => {
            let pick = tiers.find((t) => t.id === last)?.id || tiers[0].id;
            const draw = () => {
                box.innerHTML = `
                    <h2 class="os-title">How fast?</h2>
                    <div class="os-list" role="radiogroup" aria-label="Speed">
                        ${tiers.map((t) => `
                            <button type="button" role="radio" aria-checked="${t.id === pick}" class="os-row" data-id="${esc(t.id)}">
                                <span class="os-row-name">${esc(t.label)} · ${money(t.pricePerHour)}/h</span>
                                <span class="os-row-what">${esc(t.gpuName)} · ${esc(t.speed)}</span>
                            </button>`).join('')}
                    </div>
                    <div class="os-foot">
                        <button type="button" class="os-ghost" data-act="cancel">Cancel</button>
                        <button type="button" class="os-primary" data-act="ok">Turn on</button>
                    </div>`;
                box.querySelectorAll('.os-row').forEach((b) => (b.onclick = () => { pick = b.dataset.id; draw(); box.querySelector(`[data-id="${pick}"]`)?.focus(); }));
                box.querySelector('[data-act="cancel"]').onclick = () => done(null);
                box.querySelector('[data-act="ok"]').onclick = () => done(pick);
            };
            draw();
        });
        if (!tier) return null;
        remember(KEY_SPEED, tier);
        return { provider, tier };
    }

    const options = [...list.options].sort((a, b) => a.pricePerHour - b.pricePerHour);
    if (!options.length) return provider ? { provider } : {};
    const last = remembered(KEY_GPU);
    const gpu = await sheet('Choose a GPU', (box, done) => {
        let pick = options.find((o) => o.gpu === last && o.free > 0)?.gpu || list.recommended || options.find((o) => o.free > 0)?.gpu || options[0].gpu;
        const draw = () => {
            const chosen = options.find((o) => o.gpu === pick);
            box.innerHTML = `
                <h2 class="os-title">Choose a GPU</h2>
                <p class="os-note"><strong>For your makers</strong> (your AI machine). Cheapest first. You pay by the hour while it is on.</p>
                <div class="os-list os-scroll" role="radiogroup" aria-label="GPU">
                    ${options.map((o) => `
                        <button type="button" role="radio" aria-checked="${o.gpu === pick}" class="os-row" data-id="${esc(o.gpu)}" ${o.free > 0 ? '' : 'disabled'}>
                            <span class="os-row-name">${esc(o.name)} · ${money(o.pricePerHour)}/h${o.gpu === list.recommended ? ' <span class="os-tag">Suggested</span>' : ''}</span>
                            <span class="os-row-what">${o.memoryGb ? `${o.memoryGb} GB` : ''}${o.note ? ` · ${esc(o.note)}` : ''}${o.fits === 'no' ? ' · too small for video' : ''} · ${o.free > 0 ? `${o.free} free` : 'none free now'}</span>
                        </button>`).join('')}
                </div>
                <div class="os-foot">
                    <button type="button" class="os-ghost" data-act="cancel">Cancel</button>
                    <button type="button" class="os-primary" data-act="ok" ${chosen && chosen.free > 0 ? '' : 'disabled'}>${chosen ? `Turn on · ${money(chosen.pricePerHour)}/h` : 'Turn on'}</button>
                </div>`;
            box.querySelectorAll('.os-row').forEach((b) => (b.onclick = () => { pick = b.dataset.id; draw(); box.querySelector(`[data-id="${CSS.escape(pick)}"]`)?.focus(); }));
            box.querySelector('[data-act="cancel"]').onclick = () => done(null);
            box.querySelector('[data-act="ok"]').onclick = () => done(pick);
        };
        draw();
    });
    if (!gpu) return null;
    remember(KEY_GPU, gpu);
    return { ...(provider ? { provider } : {}), gpu };
}

/** Turning off asks first: it stops whatever is being made. */
function confirmOff(price) {
    return sheet('Turn off your AI machine?', (box, done) => {
        box.innerHTML = `
            <h2 class="os-title">Turn off your AI machine?</h2>
            <p class="os-note">Anything being made stops. Your pictures and videos stay in the gallery.${price ? ` It costs ${money(price)}/h while on.` : ''}</p>
            <div class="os-foot">
                <button type="button" class="os-ghost" data-act="cancel">Keep it on</button>
                <button type="button" class="os-primary os-danger" data-act="ok">Turn off</button>
            </div>`;
        box.querySelector('[data-act="cancel"]').onclick = () => done(null);
        box.querySelector('[data-act="ok"]').onclick = () => done(true);
    });
}

export function MachinePill() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'os-pill';
    btn.dataset.state = 'loading';
    btn.innerHTML = '<span class="os-dot" aria-hidden="true"></span><span class="os-pill-text">AI machine</span>';
    const text = btn.querySelector('.os-pill-text');
    let state = null;
    let busy = false;
    let timer = null;

    const show = (s) => {
        state = s;
        btn.dataset.state = s.state;
        const price = s.costPerHour ? ` · ${money(s.costPerHour)}/h` : '';
        text.textContent = `AI machine · ${LABEL[s.state] || s.state}${s.state === 'on' || s.state === 'starting' || s.state === 'downloading' ? price : ''}`;
        btn.setAttribute('aria-label', `${text.textContent}. ${s.state === 'off' ? 'Turn it on' : s.state === 'on' ? 'Turn it off' : ''}`.trim());
        btn.title = s.detail || '';
        clearTimeout(timer);
        timer = setTimeout(refresh, s.state === 'starting' || s.state === 'downloading' ? 5000 : 30000);
    };
    const refresh = () => machine.status().catch((err) => {
        text.textContent = 'AI machine · ?';
        btn.title = err.message;
        clearTimeout(timer);
        timer = setTimeout(refresh, 30000);
    });
    machine.onStatus(show);
    refresh();

    btn.onclick = async () => {
        if (busy || !state) return;
        busy = true;
        try {
            if (state.state === 'off' || state.state === 'error') {
                const pick = await choose();
                if (pick === null) return;
                text.textContent = 'AI machine · Turning on…';
                await machine.power('start', pick);
            } else if (state.state === 'on' || state.state === 'starting' || state.state === 'downloading') {
                if (!(await confirmOff(state.costPerHour))) return;
                text.textContent = 'AI machine · Turning off…';
                await machine.power('stop');
            } else if (state.state === 'unconfigured') {
                alert('Your AI machine isn’t set up on this site yet.');
            }
        } catch (err) {
            alert(err.message);
            refresh();
        } finally {
            busy = false;
        }
    };
    return btn;
}

/** Ask to turn on from anywhere (a generate that found the machine off). */
export async function askTurnOn() {
    const pick = await choose();
    if (pick === null) return;
    await machine.power('start', pick);
}
