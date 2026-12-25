/**
 * Blocks and the empty board are drawn once into off-screen canvases and then only copied,
 * so a frame costs a handful of image copies instead of hundreds of paths.
 */
import { gateOpen } from '../core/board.js';
import type { Block, BoardState } from '../core/types.js';
import { drawBlock, drawBoard, type Layout } from './renderer.js';

/** Skins that never move; every other painted skin is refreshed a few times per second. */
const STILL = new Set(['classic', 'candy', 'wood', 'brick']);
export const animated = (skin: string): boolean => !STILL.has(skin);

interface Sprite { canvas: HTMLCanvasElement; at: number; }

export class Sprites {
  private blocks = new Map<string, Sprite>();
  private board = document.createElement('canvas');
  private boardKey = '';
  private budget = 0;

  /** Call once per frame: limits how many animated sprites are repainted. */
  begin(): void { this.budget = 2; }

  clear(): void { this.blocks.clear(); this.boardKey = ''; }

  drawBoard(c: CanvasRenderingContext2D, s: BoardState, l: Layout, W: number, H: number, dpr: number, tone?: [string, string]): void {
    const key = [W, H, dpr, l.cell, s.w, s.h, tone, [...s.walls], s.gates.map(g => [g.side, g.at, g.len, g.color, gateOpen(s, g), g.shutter ? s.moves % g.shutter : 0])].join();
    if (key !== this.boardKey) {
      this.boardKey = key;
      this.board.width = Math.round(W * dpr); this.board.height = Math.round(H * dpr);
      const b = this.board.getContext('2d')!;
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBoard(b, s, l, tone);
    }
    c.drawImage(this.board, 0, 0, this.board.width / dpr, this.board.height / dpr);
  }

  drawBlock(c: CanvasRenderingContext2D, b: Block, x: number, y: number, cell: number, dpr: number, lifted: boolean, highlight: boolean, skin: string, time: number): void {
    const key = [skin, b.color, b.inner, b.cells.join(';'), b.ice, b.locked, b.key, b.bomb, b.axis, +lifted, +highlight, cell, dpr].join('|');
    const pad = Math.ceil(cell * 0.4);
    let sprite = this.blocks.get(key);
    const stale = sprite && animated(skin) && time - sprite.at > 0.09 && this.budget > 0;
    if (!sprite || stale) {
      if (!sprite) {
        if (this.blocks.size > 90) this.blocks.clear();
        const canvas = document.createElement('canvas');
        canvas.width = Math.round((Math.max(...b.cells.map(k => k[0]) as number[]) * cell + cell + pad * 2) * dpr);
        canvas.height = Math.round((Math.max(...b.cells.map(k => k[1]) as number[]) * cell + cell + pad * 2) * dpr);
        this.blocks.set(key, (sprite = { canvas, at: 0 }));
      } else this.budget--;
      const g = sprite.canvas.getContext('2d')!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, sprite.canvas.width, sprite.canvas.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBlock(g, b, pad, pad, cell, +lifted, highlight, skin, time);
      sprite.at = time;
    }
    c.drawImage(sprite.canvas, x - pad, y - pad, sprite.canvas.width / dpr, sprite.canvas.height / dpr);
  }
}
