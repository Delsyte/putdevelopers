import { canExitVia, cloneState, exitAt, fits, occupancy, reachable, size } from './board.js';
import { Rng } from './rng.js';
import { gateGap, gateLine, outlineRuns, type Outline } from './shapes.js';
import { solve, type Solution } from './solver.js';
import type { Block, BoardState, Cell, ColorId, Feature, Gate, Side } from './types.js';

export const COLORS: ColorId[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'cyan', 'pink'];

const SHAPES: Cell[][] = [
  [[0, 0]],
  [[0, 0], [1, 0]], [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]], [[1, 0], [1, 1], [0, 2], [1, 2]],
];

export interface GenOptions {
  w: number; h: number;
  blocks: number;
  colors: number;
  /** How many of each obstacle to aim for. */
  features: Partial<Record<Feature, number>>;
  /** Board outline; a plain w×h rectangle when left out. */
  outline?: Outline;
  /** Effort spent jamming the board (harder puzzles). */
  jam: number;
}

/** Doors on the outline, spread over the four sides and always visibly apart. */
function makeGates(s: BoardState, colorCount: number, rng: Rng): Gate[] {
  const colors = rng.shuffle([...COLORS]).slice(0, colorCount);
  const runs = outlineRuns(s.w, s.h, s.holes ?? new Set());
  const gates: Gate[] = [];
  for (const color of colors) {
    const options: Gate[] = [];
    for (const r of runs) for (const len of [2, 3]) for (let at = r.from; at + len <= r.from + r.len; at++) {
      const g: Gate = { side: r.side, at, len, color, line: r.line };
      if (gates.every(o => gateGap(s, o, g) >= 0.7)) options.push(g);
    }
    if (!options.length) break;
    const least = Math.min(...options.map(o => gates.filter(g => g.side === o.side).length));
    gates.push(rng.pick(options.filter(o => gates.filter(g => g.side === o.side).length === least)));
  }
  return gates;
}

function fitsGate(cells: Cell[], g: Gate): boolean {
  const horizontal = g.side === 'left' || g.side === 'right';
  return Math.max(...cells.map(c => c[horizontal ? 1 : 0])) + 1 <= g.len;
}

/** A position flush against the gate from which the block can leave. */
function doorway(s: BoardState, b: Block, g: Gate, occ: boolean[]): Cell | undefined {
  const { w, h } = size(b);
  for (let i = 0; i + (g.side === 'left' || g.side === 'right' ? h : w) <= g.len; i++) {
    const line = gateLine(s, g);
    const x = g.side === 'left' ? line : g.side === 'right' ? line - w : g.at + i;
    const y = g.side === 'top' ? line : g.side === 'bottom' ? line - h : g.at + i;
    if (fits(s, b, x, y, occ) && canExitVia(s, b, g, x, y, occ)) return [x, y];
  }
  return undefined;
}

/** Positions that do not leave the block sitting in front of its own gate. */
const restingSpots = (s: BoardState, b: Block) => reachable(s, b).filter(([x, y]) => !exitAt(s, b, x, y, true));

function freedom(s: BoardState): number {
  let total = 0;
  for (const b of s.blocks) {
    const spots = reachable(s, b);
    total += Math.min(spots.length, 12) + (spots.some(([x, y]) => exitAt(s, b, x, y, true)) ? 24 : 0);
  }
  return total;
}

/**
 * Builds a board backwards: each block enters through its own gate and slides
 * inward, so removing blocks in reverse order is a valid solution. Jamming uses
 * only reversible slides. Obstacles are added one by one and kept only if the
 * solver can still clear the board.
 */
export function generate(o: GenOptions, seed: number): BoardState {
  const rng = new Rng(seed);
  const f = o.features;
  const outline = o.outline ?? { w: o.w, h: o.h, holes: [] };
  const s: BoardState = { w: outline.w, h: outline.h, walls: new Set(), holes: new Set(outline.holes), blocks: [], gates: [], moves: 0 };
  s.gates = makeGates(s, o.colors, rng);
  // Walls only where the board surrounds them, so they never cut a shape in two.
  const open = (i: number, j: number) => i >= 0 && j >= 0 && i < s.w && j < s.h && !s.holes!.has(j * s.w + i);
  for (let i = 0, placed = 0; i < 40 && placed < (f.walls ?? 0); i++) {
    const x = 1 + rng.int(s.w - 2), y = 1 + rng.int(s.h - 2);
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => open(x + dx!, y + dy!))) { s.walls.add(y * s.w + x); placed++; }
  }

  for (let attempt = 0; attempt < o.blocks * 30 && s.blocks.length < o.blocks; attempt++) {
    const count = (g: Gate) => s.blocks.filter(b => b.color === g.color).length;
    const least = Math.min(...s.gates.map(count));
    const gate = rng.pick(attempt % 3 ? s.gates.filter(g => count(g) === least) : s.gates);
    const cells = rng.pick(attempt > o.blocks * 18 ? SHAPES.slice(0, 3) : SHAPES);
    if (!fitsGate(cells, gate)) continue;
    const b: Block = { id: 'b' + s.blocks.length, color: gate.color, cells, x: 0, y: 0, ice: 0 };
    const door = doorway(s, b, gate, occupancy(s));
    if (!door) continue;
    [b.x, b.y] = door;
    s.blocks.push(b);
    const spots = restingSpots(s, b);
    if (!spots.length) { s.blocks.pop(); continue; }
    // Prefer spots far from the door: longer routes make better puzzles.
    const far = (p: Cell) => Math.abs(p[0] - door[0]) + Math.abs(p[1] - door[1]);
    spots.sort((p, q) => far(q) - far(p));
    [b.x, b.y] = spots[rng.int(Math.max(1, Math.ceil(spots.length / 2)))]!;
  }

  decorate(s, rng, f.arrows ?? 0, (t, b) => {
    if (b.axis) return false;
    const g = t.gates.find(x => x.color === b.color)!;
    b.axis = g.side === 'left' || g.side === 'right' ? 'h' : 'v';
    return true;
  });

  // Jam: keep random slides that leave the player less freedom (fewer immediate
  // exits and fewer places to slide), which forces real setup moves.
  let cramped = freedom(s);
  for (let i = 0; i < o.jam; i++) {
    const b = rng.pick(s.blocks);
    const spots = restingSpots(s, b);
    if (!spots.length) continue;
    const from: Cell = [b.x, b.y];
    [b.x, b.y] = rng.pick(spots);
    const now = freedom(s);
    if (now <= cramped) cramped = now; else [b.x, b.y] = from;
  }

  decorate(s, rng, f.layer ?? 0, (t, b) => {
    const options = t.gates.filter(g => g.color !== b.color && fitsGate(b.cells, g));
    if (b.inner || b.axis || !options.length) return false;
    b.inner = rng.pick(options).color;
    return true;
  });
  decorate(s, rng, f.link ?? 0, (t, b) => {
    const near = t.blocks.find(o2 => o2 !== b && !o2.link && o2.cells.some(([ax, ay]) =>
      b.cells.some(([bx, by]) => Math.abs(o2.x + ax - b.x - bx) + Math.abs(o2.y + ay - b.y - by) === 1)));
    if (b.link || b.axis || !near || near.axis) return false;
    b.link = near.id; near.link = b.id;
    return true;
  });
  // Ice counts up so that each frozen block thaws at a different time.
  let thaw = 1;
  decorate(s, rng, f.ice ?? 0, (_, b) => { if (b.ice) return false; b.ice = thaw; return true; }, () => thaw++);
  if (f.lock) {
    decorate(s, rng, 1, (t, b) => {
      if (b.ice || b.locked) return false;
      const keys = t.blocks.filter(k => k !== b && !k.ice && !k.locked && k.link !== b.id);
      if (!keys.length) return false;
      rng.pick(keys).key = true;
      b.locked = true;
      return true;
    });
    if (s.blocks.some(b => b.key)) decorate(s, rng, f.lock - 1, (_, b) => { if (b.key || b.locked || b.ice) return false; b.locked = true; return true; });
  }
  for (const g of rng.shuffle([...s.gates]).slice(0, f.shutter ?? 0)) g.shutter = 3;
  return s;
}

/** Applies up to `n` changes, each only if the board stays solvable. */
function decorate(s: BoardState, rng: Rng, n: number, change: (t: BoardState, b: Block) => boolean, kept?: () => void): void {
  if (n <= 0) return;
  let done = 0, tries = 0;
  for (const id of rng.shuffle(s.blocks.map(b => b.id))) {
    if (done >= n || tries >= n + 4) return;
    const t = cloneState(s);
    if (!change(t, t.blocks.find(b => b.id === id)!)) continue;
    tries++;
    if (!solve(t, 250)) continue;
    s.blocks = t.blocks;
    done++;
    kept?.();
  }
}

export interface Built { state: BoardState; solution: Solution; }

/** Generates verified boards and keeps the one that needs the most setup moves. */
export function build(o: GenOptions, seed: number, candidates = 2): Built {
  let best: { s: BoardState; solution: Solution; score: number } | undefined;
  for (let i = 0, found = 0; i < 12 && found < candidates; i++) {
    const s = generate(o, seed + i * 7919);
    if (s.blocks.length < o.blocks - 3) continue;
    const solution = solve(s, 500);
    if (!solution) continue;
    found++;
    const score = solution.setup * 4 + s.blocks.length;
    if (!best || score > best.score) best = { s, solution, score };
  }
  if (best) return { state: armBombs(best.s, best.solution, o.features.bomb ?? 0, seed), solution: best.solution };
  const plain = generate({ ...o, features: { walls: o.features.walls }, jam: 0 }, seed);
  return { state: plain, solution: solve(plain, 3000)! };
}

function armBombs(s: BoardState, solution: Solution, n: number, seed: number): BoardState {
  const rng = new Rng(seed ^ 0x5bd1e995);
  for (const b of rng.shuffle([...s.blocks]).slice(0, n)) b.bomb = solution.gone[b.id]! + 6;
  return s;
}
