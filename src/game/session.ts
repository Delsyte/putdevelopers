/** Rules of one run: timer, move budget, bombs, scoring, boosters. No DOM here. */
import { cloneState, fromLevel, release, removeBlock, size } from '../core/board.js';
import { buildLevel, optionsFor, timeFor } from '../core/difficulty.js';
import { build } from '../core/generator.js';
import { gateLine } from '../core/shapes.js';
import { pathToNextExit, type SolverMove } from '../core/solver.js';
import type { Block, BoardState, Feature, Gate } from '../core/types.js';
import { RULES } from '../config.js';
import { LEVELS } from '../data/levels.js';
import { persist, save, today, type Booster } from '../data/save.js';

export type Mode = 'adventure' | 'classic' | 'daily';
export interface Exit { block: Block; gate: Gate; points: number; combo: number; removed: boolean; thawed: string[]; unlocked: string[]; }

interface Snapshot { blocks: Block[]; moves: number; movesLeft: number; freeMoves: number; }

export class Session {
  state: BoardState;
  timeLimit = 0;
  timeLeft = 0;
  frozen = 0;
  movesLeft = RULES.classicStartMoves;
  freeMoves = 0;
  score = 0;
  combo = 0;
  maxCombo = 0;
  released = 0;
  boards = 1;
  revives = 0;
  started = false;
  over = false;
  undosLeft = 3;
  private boardTime = 0;
  private history: Snapshot[] = [];
  private pending: Snapshot | null = null;

  constructor(readonly mode: Mode, readonly level = 1) {
    if (mode === 'adventure') {
      const data = LEVELS[level - 1];
      if (data) {
        this.state = fromLevel(data);
        this.timeLimit = data.time;
      } else {
        const built = buildLevel(level);
        this.state = built.state;
        this.timeLimit = built.time;
      }
    } else if (mode === 'daily') {
      const { state, solution } = build(optionsFor(24), Number(today().replace(/-/g, '')));
      this.state = state;
      this.timeLimit = timeFor(state.blocks.length, 0, solution.setup);
    } else {
      this.state = this.classicBoard();
    }
    this.timeLeft = this.timeLimit;
  }

  /** Obstacles on the current board, for the "new obstacle" cards. */
  features(): Feature[] {
    const b = this.state.blocks, found: [Feature, boolean][] = [
      ['walls', this.state.walls.size > 0], ['arrows', b.some(x => x.axis)], ['ice', b.some(x => x.ice)], ['lock', b.some(x => x.locked)],
      ['layer', b.some(x => x.inner)], ['shutter', this.state.gates.some(g => g.shutter)], ['link', b.some(x => x.link)], ['bomb', b.some(x => x.bomb !== undefined)],
    ];
    return found.filter(f => f[1]).map(f => f[0]);
  }

  get timed(): boolean { return this.mode !== 'classic'; }
  get stars(): number {
    const r = this.timeLeft / this.timeLimit;
    return r >= 0.5 ? 3 : r >= 0.25 ? 2 : 1;
  }

  private classicBoard(): BoardState {
    return build(optionsFor(3 + this.boards * 3), Math.floor(Math.random() * 1e9), 1).state;
  }

  /** Call before a drag changes anything. */
  remember(): void {
    this.pending = { blocks: this.state.blocks.map(b => ({ ...b })), moves: this.state.moves, movesLeft: this.movesLeft, freeMoves: this.freeMoves };
  }

  get canUndo(): boolean { return this.history.length > 0 && !this.over; }

  undo(): boolean {
    const back = this.history.pop();
    if (!back) return false;
    this.state.blocks = back.blocks;
    this.state.moves = back.moves;
    this.movesLeft = back.movesLeft;
    this.freeMoves = back.freeMoves;
    this.combo = 0;
    return true;
  }

  private forget(): void { this.history = []; this.pending = null; }

  nextBoard(): void {
    this.forget();
    this.undosLeft = 3;
    this.boards++;
    this.state = this.classicBoard();
    this.boardTime = 0;
  }

  /** Advances the clock. Returns true when time has just run out. */
  tick(dt: number): boolean {
    if (this.over || !this.started || this.cleared) return false;
    this.boardTime += dt;
    if (!this.timed) return false;
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - dt); return false; }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft > 0) return false;
    this.over = true;
    return true;
  }

  /** A finished drag is one move. Returns true if a bomb went off. */
  endMove(exited: boolean): boolean {
    if (!exited) {
      this.combo = 0;
      if (this.pending) this.history.push(this.pending);
      if (this.history.length > 20) this.history.shift();
    }
    this.pending = null;
    this.state.moves++;
    let boom = false;
    for (const b of this.state.blocks) if (b.bomb !== undefined && --b.bomb <= 0) { b.bomb = 0; boom = true; }
    if (this.mode === 'classic') {
      if (this.freeMoves > 0) this.freeMoves--;
      else this.movesLeft = Math.max(0, this.movesLeft - 1);
    }
    return boom;
  }

  exit(block: Block, gate: Gate, viaBooster = false): Exit {
    this.forget();
    if (!viaBooster) this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const points = Math.round(100 * (1 + 0.5 * Math.max(0, this.combo - 1)));
    this.score += points;
    const snapshot: Block = { id: block.id, color: block.color, cells: block.cells, x: block.x, y: block.y, ice: 0 };
    // Boosters destroy the whole block; a gate peels two-layer blocks one colour at a time.
    const result = viaBooster ? removeBlock(this.state, block) : release(this.state, block);
    if (result.removed) { this.released++; save.totalBlocks++; }
    if (this.mode === 'classic') save.bestCombo = Math.max(save.bestCombo, this.combo);
    persist();
    return { block: snapshot, gate, points, combo: this.combo, ...result };
  }

  get cleared(): boolean { return this.state.blocks.length === 0; }

  /** Classic: bonus for finishing a board, plus fresh moves. */
  boardBonus(): number {
    const bonus = 500 + Math.max(0, Math.round((45 - this.boardTime) * 20));
    this.score += bonus;
    this.movesLeft += 8 + Math.min(12, 6 + Math.floor(this.boards / 2));
    return bonus;
  }

  revive(): void {
    this.revives++;
    this.over = false;
    for (const b of this.state.blocks) if (b.bomb !== undefined && b.bomb <= 3) b.bomb += 5;
    if (this.timed) { if (this.timeLeft < RULES.reviveSeconds) this.timeLeft = RULES.reviveSeconds; }
    else if (this.movesLeft < RULES.reviveMoves) this.movesLeft = RULES.reviveMoves;
  }

  private gateDistance(b: Block, g: Gate): number {
    const { w, h } = size(b);
    const line = gateLine(this.state, g);
    const x = g.side === 'left' ? line : g.side === 'right' ? line - w : g.at;
    const y = g.side === 'top' ? line : g.side === 'bottom' ? line - h : g.at;
    return Math.abs(x - b.x) + Math.abs(y - b.y);
  }

  private gateFor(b: Block): Gate {
    return this.state.gates.filter(g => g.color === b.color).sort((p, q) => this.gateDistance(b, p) - this.gateDistance(b, q))[0]!;
  }

  /** Applies a booster; returns the blocks it removed. */
  boost(kind: Booster, target?: Block): Exit[] {
    if (kind === 'freeze') {
      if (this.timed) this.frozen += RULES.freezeSeconds;
      else this.freeMoves += RULES.freezeMoves;
      return [];
    }
    let victims: Block[] = [];
    if (kind === 'hammer' && target) victims = [target];
    if (kind === 'vacuum' && target) victims = this.state.blocks.filter(b => b.color === target.color);
    if (kind === 'magnet') {
      const near = (b: Block) => this.gateDistance(b, this.gateFor(b));
      victims = [...this.state.blocks].sort((a, b) => near(a) - near(b)).slice(0, 2);
    }
    return victims.map(b => this.exit(b, this.gateFor(b), true));
  }

  /** The next helpful slide, treating shutters as waitable. */
  hint(): SolverMove | undefined { return pathToNextExit(cloneState(this.state), 3000)?.[0]; }
}
