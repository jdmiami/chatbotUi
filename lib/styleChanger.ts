/**
 * The Style Changer (Orbit's Style app and Simple's Style tab): a product video in, the same video in a
 * new look out, made by Wan VACE's restyle on the AI machine (the clip's edges keep every shape, the
 * words give the new look). This file holds what both share: the ready-made looks, the words every
 * job is written with, and the checks on the looks you save (kept in cloud storage by /api/styles).
 */

export interface StylePreset {
  id: string;
  name: string;
  /** What the tile says under its name. */
  blurb: string;
  /** The look, in the words the video maker reads. */
  prompt: string;
  /** Two colours for the tile (no pictures to download). */
  colors: [string, string];
}

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'studio', name: 'Clean studio', blurb: 'White sweep, soft light', prompt: 'a clean commercial studio shot, seamless white backdrop, soft even key light, gentle shadow under the product, crisp and premium', colors: ['#f4f2ee', '#c9c4bb'] },
  { id: 'luxury', name: 'Luxury', blurb: 'Black, gold, glossy', prompt: 'a luxury advert, deep black background, warm gold rim light, glossy reflections, slow elegant mood, high-end perfume commercial look', colors: ['#1a1510', '#b8913a'] },
  { id: 'neon', name: 'Neon night', blurb: 'Cyberpunk, wet streets', prompt: 'a neon cyberpunk night, magenta and cyan neon light, wet reflective surfaces, light haze, bold and electric', colors: ['#2b0f4a', '#14c8e6'] },
  { id: 'nature', name: 'Fresh nature', blurb: 'Leaves, sun, water drops', prompt: 'a fresh natural setting, green leaves, morning sunlight, water droplets, soft bokeh, clean and organic', colors: ['#2f6b3a', '#d8e9a8'] },
  { id: 'pastel', name: 'Soft pastel', blurb: 'Candy colours, airy', prompt: 'a soft pastel world, candy pink, mint and lilac, airy diffused light, playful and gentle', colors: ['#f6c6d8', '#bfe8dc'] },
  { id: 'anime', name: 'Anime', blurb: 'Hand-drawn, bright', prompt: 'a bright anime style, clean cel shading, crisp ink outlines, vivid colours, hand-drawn animation look', colors: ['#ff8a5c', '#5c7cff'] },
  { id: 'cartoon3d', name: '3D cartoon', blurb: 'Rounded, toy-like', prompt: 'a polished 3D animated film style, smooth rounded forms, soft global illumination, cheerful colours, toy-like', colors: ['#ffb84d', '#4dc3ff'] },
  { id: 'clay', name: 'Claymation', blurb: 'Handmade clay', prompt: 'a stop-motion claymation look, handmade plasticine textures, visible fingerprints, warm miniature set lighting', colors: ['#c8734a', '#e9c79a'] },
  { id: 'watercolor', name: 'Watercolour', blurb: 'Painted, soft edges', prompt: 'a watercolour painting, soft bleeding washes, paper texture, delicate brush edges, light and artistic', colors: ['#7fb3d5', '#f2e3c6'] },
  { id: 'oil', name: 'Oil painting', blurb: 'Rich brush strokes', prompt: 'an oil painting, rich thick brush strokes, canvas texture, deep warm colours, classical fine-art look', colors: ['#6b3b1f', '#d9a441'] },
  { id: 'comic', name: 'Comic book', blurb: 'Ink and halftone', prompt: 'a comic book panel, bold black ink lines, halftone dots, flat punchy colours, pop-art energy', colors: ['#ffd23f', '#ee4266'] },
  { id: 'sketch', name: 'Pencil sketch', blurb: 'Graphite on paper', prompt: 'a pencil sketch, graphite lines and cross-hatching on textured paper, black and white, hand-drawn', colors: ['#e8e6e1', '#5a5a5a'] },
  { id: 'vintage', name: 'Vintage film', blurb: '70s grain, warm', prompt: 'a vintage 1970s film look, warm faded colours, soft film grain, gentle light leaks, nostalgic', colors: ['#c98b4a', '#6f8f7a'] },
  { id: 'noir', name: 'Film noir', blurb: 'Black and white, hard light', prompt: 'a black and white film noir look, hard dramatic shadows, venetian-blind light, high contrast, moody', colors: ['#111111', '#9a9a9a'] },
  { id: 'cinematic', name: 'Cinematic', blurb: 'Teal and orange, epic', prompt: 'a cinematic blockbuster look, teal and orange grade, anamorphic flares, shallow depth of field, epic mood', colors: ['#0f4c5c', '#e36414'] },
  { id: 'lowpoly', name: 'Low poly', blurb: 'Faceted 3D shapes', prompt: 'a low-poly 3D look, faceted geometric surfaces, flat shaded triangles, clean gradient background', colors: ['#3d5a80', '#ee6c4d'] },
];

/** The words every Style Changer job starts with: the product stays itself, everything else takes the look. */
export function productLead(product: string): string {
  const p = clean(product, 120);
  return p
    ? `A product video of ${p}. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.`
    : 'A product video. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.';
}

/**
 * What the video maker reads: the product line, then the look (a ready-made one, your words, and the
 * look read from a photo, in that order), then a short close that keeps it an advert.
 */
export function composeStylePrompt({ product = '', look = '', words = '', fromPhoto = '' }: { product?: string; look?: string; words?: string; fromPhoto?: string }): string {
  const parts = [clean(look, 600), clean(words, 600), clean(fromPhoto, 600)].filter(Boolean);
  if (!parts.length) return '';
  return `${productLead(product)} Restyle the whole video as ${parts.join('; ')}. Smooth, steady motion, polished advert quality.`.slice(0, 2000);
}

/** A look you saved: a name, and the words (and colours for its tile). */
export interface SavedStyle {
  id: string;
  name: string;
  prompt: string;
  colors: [string, string];
  at: number;
}

export const SAVED_MAX = 40;

/** Checks the looks a page sends to be kept: up to 40, each with a name and words; anything else is dropped. */
export function cleanSaved(input: unknown): SavedStyle[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: SavedStyle[] = [];
  for (const x of input) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    const name = clean(o.name, 40);
    const prompt = clean(o.prompt, 600);
    const id = String(o.id ?? '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
    if (!name || !prompt || !id || seen.has(id)) continue;
    seen.add(id);
    const colors = Array.isArray(o.colors) && o.colors.length === 2 && o.colors.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? (o.colors as [string, string]) : (['#3a3550', '#8b9cff'] as [string, string]);
    const at = Number.isFinite(Number(o.at)) ? Number(o.at) : 0;
    out.push({ id, name, prompt, colors, at });
    if (out.length >= SAVED_MAX) break;
  }
  return out;
}

/** What the vision model is asked when you copy a photo's look. */
export const LOOK_FROM_PHOTO_ASK =
  'Describe only the visual style of this picture so a video maker can copy it onto another video: the colours, the light, the mood, the background or setting, the texture, and the art style (photo, painting, 3D, drawing). Do not describe the objects or people in it. One line of 20 to 45 words, no lists, no quotes.';

function clean(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/[\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
