/**
 * The Style Changer's looks, from the site (/api/styles): the ready-made ones, the ones you saved (kept
 * in cloud storage, so Orbit and Simple, iPhone and iPad all see them), and a photo's look in words.
 * The words each job is written with mirror lib/styleChanger.ts (composeStylePrompt).
 */

export interface StyleLook {
  id: string;
  name: string;
  blurb?: string;
  prompt: string;
  colors: [string, string];
  at?: number;
}

export interface StylesState {
  presets: StyleLook[];
  saved: StyleLook[];
  /** Cloud storage is set up (saving works). */
  configured: boolean;
}

const ENDPOINT = '/api/styles';

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error || `That did not work (${res.status}).`);
  return body;
}

export async function loadStyles(): Promise<StylesState> {
  const r = await json<StylesState>(await fetch(ENDPOINT, { cache: 'no-store', credentials: 'same-origin' }));
  return { presets: r.presets ?? [], saved: r.saved ?? [], configured: r.configured !== false };
}

export async function saveStyles(saved: StyleLook[]): Promise<StyleLook[]> {
  const r = await json<{ saved: StyleLook[] }>(
    await fetch(ENDPOINT, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'save', saved }) }),
  );
  return r.saved ?? [];
}

/** A photo's look, in words (a picture as a data URL). */
export async function lookFromPhoto(image: string): Promise<string> {
  const r = await json<{ look: string }>(
    await fetch(ENDPOINT, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'look', image }) }),
  );
  return r.look;
}

const clean = (v: string, max: number) => v.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** The product line every job starts with (as lib/styleChanger.ts productLead). */
export function productLead(product: string): string {
  const p = clean(product, 120);
  return p
    ? `A product video of ${p}. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.`
    : 'A product video. Keep the product recognisable: the same shape, proportions, logo and colours, sharp and in focus.';
}

/** What the video maker reads (as lib/styleChanger.ts composeStylePrompt). Empty: no look picked yet. */
export function composeStylePrompt({ product = '', look = '', words = '', fromPhoto = '' }: { product?: string; look?: string; words?: string; fromPhoto?: string }): string {
  const parts = [clean(look, 600), clean(words, 600), clean(fromPhoto, 600)].filter(Boolean);
  if (!parts.length) return '';
  return `${productLead(product)} Restyle the whole video as ${parts.join('; ')}. Smooth, steady motion, polished advert quality.`.slice(0, 2000);
}

/** Shrink a photo on the phone before it goes anywhere (longest side `max`), as a JPEG data URL. */
export function shrinkPhoto(file: Blob, max = 1024): Promise<string> {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      bad(new Error('That picture could not be read.'));
    };
    img.src = url;
  });
}

/** A fresh id for a look you save. */
export const newLookId = () => `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
