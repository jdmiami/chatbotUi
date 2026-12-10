// Open Studio's "Your GPU" models: the makers on your AI machine (see orbitMachine.js).
//
// Upstream this file listed the desktop app's own engines (sd.cpp and Wan2GP). Here every entry is
// one of your AI machine's makers: provider 'orbit', `maker` is the machine's maker id. The video
// makers appear twice, once from words and once from a start picture (Video studio's two lists).
import { DEFAULT_MAKERS } from './orbitMachine.js';

const RATIOS = ['1:1', '16:9', '9:16'];

const entry = (m, extra = {}) => ({
    id: `orbit:${m.id}${extra.needsImage ? ':image' : ''}`,
    name: m.name,
    description: m.blurb,
    type: m.kind,
    family: m.id,
    provider: 'orbit',
    maker: m.id,
    aspectRatios: RATIOS,
    tags: m.builtIn ? ['built-in'] : [],
    ...extra,
});

export const LOCAL_MODEL_CATALOG = [
    ...DEFAULT_MAKERS.filter((m) => m.kind === 'image').map((m) => entry(m)),
    ...DEFAULT_MAKERS.filter((m) => m.kind === 'video').map((m) => entry(m)),
    ...DEFAULT_MAKERS.filter((m) => m.kind === 'video').map((m) => entry(m, { needsImage: true, name: `${m.name} · from a picture` })),
];

export function getLocalModelById(id) {
    return LOCAL_MODEL_CATALOG.find(m => m.id === id) || null;
}

/** A video maker on your AI machine (the Video studio's "local" path; the name is upstream's). */
export const isWan2gpModelId = (id) => getLocalModelById(id)?.type === 'video';
export const isLocalModelId  = (id) => !!getLocalModelById(id);

export const localT2VModels = LOCAL_MODEL_CATALOG.filter(m => m.type === 'video' && !m.needsImage);
export const localI2VModels = LOCAL_MODEL_CATALOG.filter(m => m.type === 'video' &&  m.needsImage);
