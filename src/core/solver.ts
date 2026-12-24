import { cloneState, exitAt, group, movable, moveGroup, occupancy, reachable, release } from './board.js';
import type { BoardState, Gate } from './types.js';

export interface SolverMove { id: string; x: number; y: number; exitId?: string; gate?: Gate; }

/** A block that can leave the board now (possibly after sliding). Shutters can be waited out. */
export function findExit(s: BoardState): SolverMove | undefined {
  for (const b of s.blocks) {
    if (!movable(s, b)) continue;
    const occ = occupancy(s, group(s, b));
    for (const [x, y] of reachable(s, b, occ)) {
      const e = exitAt(s, b, x, y, true, occ);
      if (e) return { id: b.id, x, y, exitId: e.member.id, gate: e.gate };
    }
  }
  return undefined;
}

export function applyMove(s: BoardState, m: SolverMove): void {
  moveGroup(s, s.blocks.find(o => o.id === m.id)!, m.x, m.y);
  if (m.exitId) release(s, s.blocks.find(o => o.id === m.exitId)!);
}

const key = (s: BoardState) => s.blocks.map(b => `${b.id}:${b.x},${b.y}`).join(';');

/**
 * Shortest list of moves ending in an exit (breadth-first).
 * Exits only ever free space, so taking any available exit is always safe.
 */
export function pathToNextExit(s: BoardState, maxNodes = 3000): SolverMove[] | undefined {
  const queue: { state: BoardState; path: SolverMove[] }[] = [{ state: s, path: [] }];
  const seen = new Set([key(s)]);
  let nodes = 0;
  for (let i = 0; i < queue.length; i++) {
    const { state, path } = queue[i]!;
    const exit = findExit(state);
    if (exit) return [...path, exit];
    for (const b of state.blocks) {
      for (const [x, y] of reachable(state, b).slice(1)) {
        const next = cloneState(state);
        moveGroup(next, next.blocks.find(o => o.id === b.id)!, x, y);
        const k = key(next);
        if (seen.has(k)) continue;
        seen.add(k);
        if (++nodes > maxNodes) return undefined;
        queue.push({ state: next, path: [...path, { id: b.id, x, y }] });
      }
    }
  }
  return undefined;
}

export interface Solution {
  moves: number;
  /** Moves that did not release anything. */
  setup: number;
  /** Move number at which each block left the board. */
  gone: Record<string, number>;
}

export function solve(start: BoardState, maxNodes = 3000): Solution | undefined {
  const s = cloneState(start);
  let moves = 0, setup = 0;
  const gone: Record<string, number> = {};
  while (s.blocks.length) {
    const path = pathToNextExit(s, maxNodes);
    if (!path) return undefined;
    for (const m of path) {
      moves++;
      applyMove(s, m);
      if (m.exitId && !s.blocks.some(b => b.id === m.exitId)) gone[m.exitId] = moves;
    }
    setup += path.length - 1;
  }
  return { moves, setup, gone };
}
