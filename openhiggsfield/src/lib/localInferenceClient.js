// Frontend client for "Your GPU" — the same surface the studios used for the desktop app's local
// engines (window.localAI over Electron IPC), now backed by your AI machine (orbitMachine.js).
// The desktop-only parts (downloading engines and weights, Wan2GP folders) are gone: the machine
// keeps its own makers.

import { getLocalModelById, LOCAL_MODEL_CATALOG } from './localModels.js';
import { machine, fileToDataUrl } from './orbitMachine.js';

/** Always on in Open Studio: your AI machine is the engine (it may be off; generate says so). */
export const isLocalAIAvailable = () => true;

class LocalInferenceClient {
    /** Start frames go with the job as a data URL. Returns { url } like upstream's upload. */
    async uploadFileToWan2gp(file) {
        return { url: await fileToDataUrl(file) };
    }

    /**
     * Every model with whether it can be made right now: the machine on, and its maker ready
     * (downloaded and loaded). `unavailableReason` says why not, in plain words.
     */
    async listModels() {
        let makers = null;
        let off = 'Your AI machine is off. Tap “AI machine” at the top to turn it on.';
        try {
            const s = await machine.status();
            if (s.state === 'on') makers = await machine.makers();
            else if (s.state === 'starting' || s.state === 'downloading') off = 'Your AI machine is starting. It is ready in a few minutes.';
        } catch (err) {
            off = err.message;
        }
        return LOCAL_MODEL_CATALOG.map((m) => {
            if (!makers) return { ...m, ready: false, unavailableReason: off };
            const mk = makers.find((x) => x.id === m.maker);
            if (!mk) return { ...m, ready: false, unavailableReason: `${m.name} isn’t on your AI machine. Add it from Orbit’s Store.` };
            const ready = mk.ready !== false;
            return {
                ...m,
                ready,
                unavailableReason: ready ? null : mk.problem || (mk.downloaded === false ? `${m.name} is still downloading (${Math.round(mk.percent || 0)}%).` : `${m.name} is loading.`),
            };
        });
    }

    async generate(params) {
        const model = getLocalModelById(params.model);
        if (!model) throw new Error('Pick one of your machine’s makers first.');
        if (model.needsImage && !params.image) throw new Error('Add a start picture first.');
        return machine.generate({
            maker: model.maker,
            kind: model.type,
            prompt: params.prompt,
            aspect_ratio: params.aspect_ratio,
            image: model.needsImage ? params.image : undefined,
        });
    }

    cancelGeneration() {
        machine.cancelGeneration();
    }

    onProgress(callback) {
        return machine.onProgress(callback);
    }
}

export const localAI = new LocalInferenceClient();
