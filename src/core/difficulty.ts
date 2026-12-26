/** How the game gets harder with the level number. There is no last level. */
import { build, type Built, type GenOptions } from './generator.js';
import { Rng } from './rng.js';
import { outlineFor } from './shapes.js';
import type { Feature } from './types.js';

/** Level at which each obstacle first appears. */
export const UNLOCKS: Record<Exclude<Feature, 'walls'>, number> = { arrows: 4, ice: 5, lock: 8, layer: 12, shutter: 17, link: 23, bomb: 30 };

/** The board stops growing here so cells stay big enough to drag on a phone. */
export const MAX_W = 8, MAX_H = 11;

export function optionsFor(level: number): GenOptions {
  const n = level, rng = new Rng(n * 2654435761);
  const unlocked = (Object.keys(UNLOCKS) as (keyof typeof UNLOCKS)[]).filter(k => n >= UNLOCKS[k]);
  const fresh = unlocked.filter(k => UNLOCKS[k] === n);
  const picks = [...fresh, ...rng.shuffle(unlocked.filter(k => !fresh.includes(k)))].slice(0, Math.min(5, 1 + Math.floor(n / 14) + fresh.length));
  const features: GenOptions['features'] = { walls: n < 7 ? 0 : Math.min(6, 1 + Math.floor(n / 18)) };
  for (const k of picks) {
    const growth = Math.floor((n - UNLOCKS[k]) / 25);
    features[k] = k === 'bomb' ? Math.min(3, 1 + growth) : k === 'shutter' || k === 'link' ? Math.min(2, 1 + growth) : Math.min(4, 1 + growth);
  }
  // Waiting for a shutter would burn bomb moves, so never both on one board.
  if (features.bomb && features.shutter) delete features.shutter;
  const w = n < 14 ? 6 : n < 40 ? 7 : MAX_W;
  const h = n < 9 ? 7 : n < 22 ? 8 : n < 40 ? 9 : n < 70 ? 10 : MAX_H;
  const outline = outlineFor(n, w, h, n < 40 ? 0 : n < 70 ? 9 : MAX_H);
  const area = outline.w * outline.h - outline.holes.length;
  return {
    w, h, outline,
    blocks: Math.min(19, 6 + Math.floor(n / 4.5), Math.floor(area / 4.2)),
    colors: Math.min(8, 4 + Math.floor(n / 14)),
    features,
    jam: Math.min(220, 30 + n * 5),
  };
}

export function timeFor(blocks: number, layers: number, setup: number): number {
  return 30 + (blocks + layers) * 9 + setup * 5;
}

/** Deterministic: everyone gets the same level N. */
export function buildLevel(level: number, candidates = level < 12 ? 3 : 2): Built & { time: number } {
  const built = build(optionsFor(level), level * 104729, candidates);
  const b = built.state.blocks;
  return { ...built, time: timeFor(b.length, b.filter(x => x.inner).length, built.solution.setup) };
}
