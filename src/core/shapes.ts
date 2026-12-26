/** Board outlines and where doors may sit on them. */
import type { Gate, Side } from './types.js';

const SHAPES: string[][] = [
  ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...'], // heart
  ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'], // plus
  ['...##...', '..####..', '.######.', '########', '########', '.######.', '..####..', '...##...'], // diamond
  ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'], // octagon
  ['#######', '#######', '.#####.', '..###..', '..###..', '.#####.', '#######', '#######'], // hourglass
  ['.#####.', '#######', '###.###', '##...##', '###.###', '#######', '.#####.'], // donut
  ['###.###', '###.###', '###.###', '#######', '#######', '###.###', '###.###', '###.###'], // H
  ['###..###', '###..###', '###..###', '###..###', '########', '########', '.######.'], // U
  ['########', '########', '########', '..####..', '..####..', '..####..', '..####..', '..####..'], // T
  ['####...', '####...', '####...', '####...', '#######', '#######', '#######'], // L
  ['###.....', '####....', '#####...', '######..', '#######.', '########', '########'], // stairs
  ['#####...', '#####...', '######..', '.######.', '..######', '...#####', '...#####'], // zigzag
  ['##....##', '###..###', '########', '.######.', '.######.', '########', '###..###', '##....##'], // butterfly
  ['...##...', '..####..', '.######.', '########', '.######.', '########', '..####..', '..####..'], // tree
  ['#..##..#', '##.##.##', '########', '########', '########', '########', '.######.'], // crown
  ['########', '########', '########', '.######.', '..####..', '...##...', '..####..', '.######.'], // trophy
];

export interface Outline { w: number; h: number; holes: number[]; }

/**
 * The outline of a level: tutorials are plain rectangles, after that the shapes
 * take turns (with a rectangle now and then). `tall` repeats middle rows so late
 * levels get more room.
 */
export function outlineFor(level: number, w: number, h: number, tall: number): Outline {
  const turn = (level - 6) % (SHAPES.length + 1);
  if (level < 6 || turn === SHAPES.length) return { w, h, holes: [] };
  const rows = [...SHAPES[turn]!];
  while (rows.length < tall) { const mid = rows.length >> 1; rows.splice(mid, 0, rows[mid]!); }
  const width = rows[0]!.length, holes: number[] = [];
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '#') holes.push(j * width + i); }));
  return { w: width, h: rows.length, holes };
}

/** The grid line a door sits on: columns for left/right, rows for top/bottom. */
export const gateLine = (s: { w: number; h: number }, g: Gate): number =>
  g.line ?? (g.side === 'bottom' ? s.h : g.side === 'right' ? s.w : 0);

export interface Run { side: Side; line: number; from: number; len: number; }

/** Straight stretches of outline that open onto nothing: the places a door can go. */
export function outlineRuns(w: number, h: number, holes: Set<number>): Run[] {
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && !holes.has(j * w + i);
  const out: Run[] = [];
  for (const side of ['top', 'bottom', 'left', 'right'] as Side[]) {
    const flat = side === 'top' || side === 'bottom', back = side === 'top' || side === 'left';
    for (let a = 0; a < (flat ? h : w); a++) {
      let from = -1;
      for (let b = 0; b <= (flat ? w : h); b++) {
        const i = flat ? b : a, j = flat ? a : b, step = back ? -1 : 1;
        let edge = inside(i, j);
        for (let n = 1; edge && n <= Math.max(w, h); n++) edge = !inside(i + (flat ? 0 : step * n), j + (flat ? step * n : 0));
        if (edge && from < 0) from = b;
        if (!edge && from >= 0) { out.push({ side, line: back ? a : a + 1, from, len: b - from }); from = -1; }
      }
    }
  }
  return out;
}

/** Door area in cell units: [left, top, right, bottom]. */
export function gateZone(s: { w: number; h: number }, g: Gate): [number, number, number, number] {
  const line = gateLine(s, g), a = g.at + 0.16, b = g.at + g.len - 0.16;
  const out = g.side === 'top' || g.side === 'left' ? -0.36 : 0.36;
  const lo = Math.min(line, line + out), hi = Math.max(line, line + out);
  return g.side === 'top' || g.side === 'bottom' ? [a, lo, b, hi] : [lo, a, hi, b];
}

/** Shortest distance between two doors, so none of them ever run into each other. */
export function gateGap(s: { w: number; h: number }, p: Gate, q: Gate): number {
  const a = gateZone(s, p), b = gateZone(s, q);
  return Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
}
