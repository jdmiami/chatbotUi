/** Types for engine.js, the Orbit 0.6 sprite-stack pixel-art engine. */
export type ThingKey = 'make' | 'movies' | 'draw' | 'gallery' | 'store' | 'computers' | 'settings' | 'gpu' | 'writer';

/** A light effect collected while drawing (bloom points, the projector beam), drawn after with drawFx. */
export type Fx = Record<string, unknown>;

export interface Model {
  /** Slices with something in them (fine units). */
  top: number;
  /** Furthest filled point from the centre (fine units). */
  rad: number;
  w: number;
  d: number;
}

export const TAU: number;
/** Camera squash for depth. */
export const Q: number;
/** Height of one slice, per unit of scale. */
export const LIFT: number;
/** Fine voxels per design unit. */
export const RES: number;
export function hx(hex: string): [number, number, number];
/** A stable 0–1 noise value. */
export function hash(x: number, y: number, z: number): number;
/** Draw one object at (X, Y) on a 2D context. f = animation frame, fog 0–1, t = time in ms. */
export function drawThing(
  g: CanvasRenderingContext2D,
  k: ThingKey,
  f: number,
  X: number,
  Y: number,
  s: number,
  ang: number,
  fog: number,
  fx: Fx[] | null,
  t: number,
  refl?: boolean,
): Model;
/** Draw the collected light effects, scaled by k. */
export function drawFx(g: CanvasRenderingContext2D, fx: Fx[], k: number): void;
export function getV(k: ThingKey, f: number): Model;
