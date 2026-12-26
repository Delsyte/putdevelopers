import { gateLine } from './shapes.js';
import type { Block, BoardState, Cell, Gate, LevelData, Side } from './types.js';

export const DIRS: Record<Side, Cell> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

export function size(b: Block): { w: number; h: number } {
  return { w: Math.max(...b.cells.map(c => c[0])) + 1, h: Math.max(...b.cells.map(c => c[1])) + 1 };
}

/** The block plus whatever is chained to it. */
export function group(s: BoardState, b: Block): Block[] {
  const partner = b.link ? s.blocks.find(o => o.id === b.link) : undefined;
  return partner ? [b, partner] : [b];
}

export const movable = (s: BoardState, b: Block): boolean => group(s, b).every(m => m.ice === 0 && !m.locked);

/** Occupancy grid without the given blocks: true = blocked. */
export function occupancy(s: BoardState, except: Block[] = []): boolean[] {
  const occ = new Array<boolean>(s.w * s.h).fill(false);
  for (const i of s.walls) occ[i] = true;
  if (s.holes) for (const i of s.holes) occ[i] = true;
  for (const b of s.blocks) {
    if (except.includes(b)) continue;
    for (const [cx, cy] of b.cells) occ[(b.y + cy) * s.w + b.x + cx] = true;
  }
  return occ;
}

export function fits(s: BoardState, b: Block, x: number, y: number, occ: boolean[]): boolean {
  return b.cells.every(([cx, cy]) => {
    const px = x + cx, py = y + cy;
    return px >= 0 && py >= 0 && px < s.w && py < s.h && !occ[py * s.w + px];
  });
}

export function axisAllows(s: BoardState, b: Block, dx: number, dy: number): boolean {
  return group(s, b).every(m => !m.axis || (m.axis === 'h' ? dy === 0 : dx === 0));
}

/** Can the whole group move so that `b` lands on (x, y)? `occ` must exclude the group. */
export function groupFits(s: BoardState, b: Block, x: number, y: number, occ: boolean[]): boolean {
  const dx = x - b.x, dy = y - b.y;
  return group(s, b).every(m => fits(s, m, m.x + dx, m.y + dy, occ));
}

export const gateOpen = (s: BoardState, g: Gate): boolean => !g.shutter || Math.floor(s.moves / g.shutter) % 2 === 0;

/** Can a block standing at (x, y) leave straight through this gate? `occ` excludes only that block. */
export function canExitVia(s: BoardState, b: Block, g: Gate, x: number, y: number, occ: boolean[]): boolean {
  if (b.color !== g.color) return false;
  const [dx, dy] = DIRS[g.side];
  if (!axisAllows(s, b, dx, dy)) return false;
  const { w, h } = size(b);
  const horizontal = g.side === 'left' || g.side === 'right';
  const lo = horizontal ? y : x;
  if (lo < g.at || lo + (horizontal ? h : w) > g.at + g.len) return false;
  const line = gateLine(s, g), back = g.side === 'left' || g.side === 'top';
  const along = b.cells.map(c => horizontal ? x + c[0] : y + c[1]);
  if (back ? Math.min(...along) !== line : Math.max(...along) + 1 !== line) return false;
  for (let k = 1; k <= Math.max(s.w, s.h); k++) {
    for (const [cx, cy] of b.cells) {
      const px = x + cx + dx * k, py = y + cy + dy * k, n = horizontal ? px : py;
      // Everything past the door line is outside the board.
      if (back ? n < line : n >= line) continue;
      if (occ[py * s.w + px]) return false;
    }
  }
  return true;
}

export interface ExitChoice { member: Block; gate: Gate; }

/**
 * A member of the group that can leave once `b` stands at (x, y).
 * With `waiting`, closed shutters count too (the player can wait for them).
 */
export function exitAt(s: BoardState, b: Block, x = b.x, y = b.y, waiting = false, outer?: boolean[]): ExitChoice | undefined {
  const members = group(s, b);
  if (!movable(s, b)) return undefined;
  const dx = x - b.x, dy = y - b.y;
  const base = outer ?? occupancy(s, members);
  for (const m of members) {
    let occ = base;
    if (members.length > 1) {
      occ = base.slice();
      for (const o of members) if (o !== m) for (const [cx, cy] of o.cells) occ[(o.y + dy + cy) * s.w + o.x + dx + cx] = true;
    }
    const gate = s.gates.find(g => (waiting || gateOpen(s, g)) && canExitVia(s, m, g, m.x + dx, m.y + dy, occ));
    if (gate) return { member: m, gate };
  }
  return undefined;
}

/** Every position `b` can slide to (including where it is now). */
export function reachable(s: BoardState, b: Block, occ = occupancy(s, group(s, b))): Cell[] {
  if (!movable(s, b)) return [[b.x, b.y]];
  const out: Cell[] = [[b.x, b.y]];
  const seen = new Set<number>([b.y * 64 + b.x]);
  for (let i = 0; i < out.length; i++) {
    const [x, y] = out[i]!;
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy, key = ny * 64 + nx;
      if (!axisAllows(s, b, dx, dy) || seen.has(key) || !groupFits(s, b, nx, ny, occ)) continue;
      seen.add(key);
      out.push([nx, ny]);
    }
  }
  return out;
}

export function moveGroup(s: BoardState, b: Block, x: number, y: number): void {
  const dx = x - b.x, dy = y - b.y;
  for (const m of group(s, b)) { m.x += dx; m.y += dy; }
}

export interface Release { removed: boolean; thawed: string[]; unlocked: string[]; }

/** Removes a block and applies every knock-on effect. */
export function removeBlock(s: BoardState, b: Block): Release {
  s.blocks = s.blocks.filter(o => o !== b);
  const thawed: string[] = [], unlocked: string[] = [];
  for (const o of s.blocks) {
    if (o.ice > 0 && --o.ice === 0) thawed.push(o.id);
    if (o.link === b.id) delete o.link;
    if (b.key && o.locked) { delete o.locked; unlocked.push(o.id); }
  }
  return { removed: true, thawed, unlocked };
}

/** A block goes through a gate: two-layer blocks only shed their outer colour. */
export function release(s: BoardState, b: Block): Release {
  if (!b.inner) return removeBlock(s, b);
  b.color = b.inner;
  delete b.inner;
  return { removed: false, thawed: [], unlocked: [] };
}

export function cloneState(s: BoardState): BoardState {
  return { ...s, blocks: s.blocks.map(b => ({ ...b })), gates: s.gates };
}

export function fromLevel(l: LevelData): BoardState {
  return { w: l.w, h: l.h, walls: new Set(l.walls), holes: new Set(l.holes), blocks: l.blocks.map(b => ({ ...b })), gates: l.gates.map(g => ({ ...g })), moves: 0 };
}

export function toLevel(s: BoardState, id: number, time: number): LevelData {
  return { id, time, w: s.w, h: s.h, walls: [...s.walls], ...(s.holes?.size ? { holes: [...s.holes] } : {}), blocks: s.blocks, gates: s.gates };
}
