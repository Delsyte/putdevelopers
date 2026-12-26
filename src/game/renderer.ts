import { gateZone } from '../core/shapes.js';
import type { Block, BoardState, ColorId, Gate } from '../core/types.js';
import { PAINT } from './skins.js';
import { drawIcon, type IconName } from '../ui/icons.js';

/** [top face, side/shadow, highlight]. */
export const PALETTE: Record<ColorId, [string, string, string]> = {
  red: ['#ff4d6d', '#b81d43', '#ff8ca0'], blue: ['#3d8bff', '#1c52b8', '#86b8ff'],
  green: ['#35d07f', '#178a4f', '#82e8b2'], yellow: ['#ffc93c', '#c28a00', '#ffe08a'],
  purple: ['#9b6bff', '#6234c4', '#c3a5ff'], orange: ['#ff8a34', '#bd5508', '#ffb67f'],
  cyan: ['#22d3ee', '#0c8ca3', '#86eaf8'], pink: ['#ff6fd1', '#b82f8c', '#ffaae4'],
};
export interface Layout { cell: number; x: number; y: number; frame: number; }

export function layoutFor(s: BoardState, width: number, height: number): Layout {
  const cell = Math.floor(Math.min(width / (s.w + 1.1), height / (s.h + 1.1), 84));
  return { cell, frame: cell * 0.36, x: (width - cell * s.w) / 2, y: (height - cell * s.h) / 2 };
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

/** Union of the board's cells, grown by `grow`, so any outline reads as one smooth tray. */
function outline(c: CanvasRenderingContext2D, s: BoardState, l: Layout, grow: number, dy: number): void {
  const { cell } = l, r = Math.max(cell * 0.3, grow);
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < s.w && j < s.h && !s.holes?.has(j * s.w + i);
  c.beginPath();
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    if (!inside(i, j)) continue;
    const x = l.x + i * cell, y = l.y + j * cell + dy;
    c.roundRect(x - grow, y - grow, cell + grow * 2, cell + grow * 2, r);
    // Bridges keep neighbouring cells joined without bumps.
    if (inside(i + 1, j)) c.rect(x + cell - r, y - grow, r * 2, cell + grow * 2);
    if (inside(i, j + 1)) c.rect(x - grow, y + cell - r, cell + grow * 2, r * 2);
    if (inside(i + 1, j) && inside(i, j + 1) && inside(i + 1, j + 1)) c.rect(x + cell - r, y + cell - r, r * 2, r * 2);
  }
}

/** Limits drawing to the board, a little generous so a lifted block keeps its top edge. */
export function clipBoard(c: CanvasRenderingContext2D, s: BoardState, l: Layout): void {
  const { cell } = l, m = cell * 0.14;
  c.beginPath();
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    if (!s.holes?.has(j * s.w + i)) c.rect(l.x + i * cell - m, l.y + j * cell - m, cell + m * 2, cell + m * 2);
  }
  c.clip('nonzero');
}

/** The empty tray. Doors are drawn live on top because they move. */
export function drawBoard(c: CanvasRenderingContext2D, s: BoardState, l: Layout, tone?: [string, string]): void {
  const { cell, frame } = l;
  const layer = (grow: number, dy: number, color: string) => { c.fillStyle = color; outline(c, s, l, grow, dy); c.fill('nonzero'); };
  layer(frame + 4, 9, 'rgba(8,4,28,.34)');
  layer(frame, 5, '#171238');
  layer(frame, 0, tone?.[0] ?? '#4a3f8f');
  layer(frame, 0, 'rgba(255,255,255,.2)');
  layer(frame - 3, 0, tone?.[0] ?? '#4a3f8f');
  layer(4, 0, 'rgba(8,4,28,.45)');
  layer(1, 0, tone?.[1] ?? '#241d52');
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    if (s.holes?.has(j * s.w + i)) continue;
    c.fillStyle = tone ? ((i + j) % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.11)') : (i + j) % 2 ? '#2a2260' : '#2e266a';
    roundRect(c, l.x + i * cell + 1.5, l.y + j * cell + 1.5, cell - 3, cell - 3, cell * 0.14); c.fill();
    if (s.walls.has(j * s.w + i)) drawWall(c, l.x + i * cell, l.y + j * cell, cell);
  }
}

function drawWall(c: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  c.fillStyle = '#4b4670';
  roundRect(c, x + 3, y + 3, cell - 6, cell - 6, cell * 0.16); c.fill();
  c.fillStyle = '#7b75a6';
  roundRect(c, x + 3, y + 3, cell - 6, cell - 12, cell * 0.16); c.fill();
  c.fillStyle = '#4b4670';
  for (const [dx, dy] of [[0.25, 0.22], [0.72, 0.22], [0.25, 0.66], [0.72, 0.66]] as const) {
    c.beginPath(); c.arc(x + cell * dx, y + cell * dy, cell * 0.05, 0, Math.PI * 2); c.fill();
  }
}

export function gateRect(s: BoardState, l: Layout, g: Gate): { x: number; y: number; w: number; h: number } {
  const [x0, y0, x1, y1] = gateZone(s, g);
  return { x: l.x + x0 * l.cell, y: l.y + y0 * l.cell, w: (x1 - x0) * l.cell, h: (y1 - y0) * l.cell };
}

/**
 * A door: one smooth bar that parts in the middle and slides to the ends, light
 * spilling out. `open` runs from 0 (shut) to 1; `shut` is a closed shutter.
 */
export function drawGate(c: CanvasRenderingContext2D, s: BoardState, l: Layout, g: Gate, open: number, shut: boolean): void {
  const r = gateRect(s, l, g), [face, side, light] = PALETTE[g.color], flat = r.w > r.h, o = open * open * (3 - 2 * open);
  const rad = Math.min(r.w, r.h) / 2, length = flat ? r.w : r.h;
  const bar = (x: number, y: number, w: number, h: number) => {
    c.fillStyle = side; roundRect(c, x, y, w, h, rad); c.fill();
    c.fillStyle = shut ? '#55507a' : face; roundRect(c, x, y, w - (flat ? 0 : 2), h - (flat ? 2 : 0), rad); c.fill();
    c.fillStyle = shut ? face : 'rgba(255,255,255,.32)';
    if (flat) roundRect(c, x + rad * 0.7, y + h * 0.16, w - rad * 1.4, h * 0.22, h * 0.11);
    else roundRect(c, x + w * 0.16, y + rad * 0.7, w * 0.22, h - rad * 1.4, w * 0.11);
    c.fill();
  };
  c.fillStyle = '#120d30'; roundRect(c, r.x - 2, r.y - 2, r.w + 4, r.h + 4, rad + 2); c.fill();
  if (o < 0.02) bar(r.x, r.y, r.w, r.h);
  else {
    c.fillStyle = face;
    for (const grow of [9, 5]) { c.globalAlpha = o * 0.18; roundRect(c, r.x - grow, r.y - grow, r.w + grow * 2, r.h + grow * 2, rad + grow); c.fill(); }
    c.globalAlpha = o; c.fillStyle = light; roundRect(c, r.x, r.y, r.w, r.h, rad); c.fill();
    c.fillStyle = '#fff'; c.globalAlpha = o * 0.6; roundRect(c, r.x + 4, r.y + 4, r.w - 8, r.h - 8, rad); c.fill();
    c.globalAlpha = 1;
    const leaf = length / 2 * (1 - o * 0.72);
    if (flat) { bar(r.x, r.y, leaf, r.h); bar(r.x + r.w - leaf, r.y, leaf, r.h); }
    else { bar(r.x, r.y, r.w, leaf); bar(r.x, r.y + r.h - leaf, r.w, leaf); }
  }
  if (g.shutter) {
    // Moves left before the shutter flips.
    const mx = r.x + r.w / 2, my = r.y + r.h / 2;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(mx, my, l.frame * 0.44, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a2260'; c.font = `900 ${Math.round(l.frame * 0.62)}px system-ui`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(g.shutter - (s.moves % g.shutter)), mx, my + 1);
  }
}

/** Union of rounded cell squares plus bridges, so polyominoes read as one piece. */
function shape(c: CanvasRenderingContext2D, b: Block, ox: number, oy: number, cell: number, inset: number): void {
  const has = (i: number, j: number) => b.cells.some(k => k[0] === i && k[1] === j);
  const r = cell * 0.2, size = cell - inset * 2;
  c.beginPath();
  for (const [i, j] of b.cells) {
    const x = ox + i * cell + inset, y = oy + j * cell + inset;
    c.roundRect(x, y, size, size, r);
    if (has(i + 1, j)) c.rect(x + size - r, y, inset * 2 + r * 2, size);
    if (has(i, j + 1)) c.rect(x, y + size - r, size, inset * 2 + r * 2);
    if (has(i + 1, j) && has(i, j + 1) && has(i + 1, j + 1)) c.rect(x + size - r, y + size - r, inset * 2 + r * 2, inset * 2 + r * 2);
  }
}

export function drawBlock(c: CanvasRenderingContext2D, b: Block, px: number, py: number, cell: number, lifted = 0, highlight = false, skin = 'classic', time = 0): void {
  const [face, side, light] = PALETTE[b.color];
  const depth = cell * (0.1 + lifted * 0.06), inset = cell * 0.04;
  // Layered translucent shapes instead of canvas blur, which is very slow on phones.
  const drop = 3 + lifted * 6;
  c.fillStyle = 'rgba(8,4,28,.16)';
  shape(c, b, px, py + drop + 2, cell, inset - 2.5); c.fill('nonzero');
  c.fillStyle = 'rgba(8,4,28,.26)';
  shape(c, b, px, py + drop, cell, inset - 0.5); c.fill('nonzero');
  if (highlight) {
    c.fillStyle = '#fff';
    shape(c, b, px, py - depth, cell, inset - 3); c.fill('nonzero');
    shape(c, b, px, py, cell, inset - 3); c.fill('nonzero');
  }
  c.fillStyle = side;
  shape(c, b, px, py, cell, inset); c.fill('nonzero');
  c.fillStyle = light;
  shape(c, b, px, py - depth, cell, inset); c.fill('nonzero');
  c.fillStyle = face;
  shape(c, b, px, py - depth + 1.6, cell, inset + 0.8); c.fill('nonzero');
  const paint = PAINT[skin];
  const rows = Math.max(...b.cells.map(k => k[1])) + 1;
  c.save();
  shape(c, b, px, py - depth + 1.6, cell, inset + 0.8); c.clip('nonzero');
  if (paint) b.cells.forEach(([i, j]) => paint(c, px + i * cell, py + j * cell - depth, cell, time, i * 3 + j * 7 + b.color.length, face));
  const shade = c.createLinearGradient(0, py - depth, 0, py + rows * cell - depth);
  shade.addColorStop(0, 'rgba(255,255,255,.2)'); shade.addColorStop(0.5, 'rgba(255,255,255,0)'); shade.addColorStop(1, 'rgba(0,0,0,.16)');
  c.fillStyle = shade; c.fillRect(px, py - depth, cell * 8, rows * cell + 2);
  c.restore();
  for (const [i, j] of b.cells) {
    const x = px + i * cell, y = py + j * cell - depth;
    c.fillStyle = light;
    c.globalAlpha = 0.45;
    roundRect(c, x + cell * 0.18, y + cell * 0.14, cell * 0.64, cell * 0.14, cell * 0.07); c.fill();
    c.globalAlpha = 1;
    if (b.inner) {
      c.fillStyle = PALETTE[b.inner][1];
      roundRect(c, x + cell * 0.21, y + cell * 0.31, cell * 0.58, cell * 0.56, cell * 0.14); c.fill();
      c.fillStyle = PALETTE[b.inner][0];
      roundRect(c, x + cell * 0.21, y + cell * 0.28, cell * 0.58, cell * 0.54, cell * 0.14); c.fill();
    }
  }
  const center = (n: number): [number, number] => {
    const [i, j] = b.cells[n % b.cells.length]!;
    return [px + i * cell + cell / 2, py + j * cell - depth + cell / 2];
  };
  if (b.ice > 0 || b.locked) {
    c.fillStyle = b.locked ? 'rgba(20,16,52,.55)' : 'rgba(190,235,255,.72)';
    shape(c, b, px, py - depth, cell, inset * 2); c.fill('nonzero');
  }
  const badges: { icon: IconName; text?: string; bg: string; fg: string }[] = [];
  if (b.ice > 0) badges.push({ icon: 'snow', text: String(b.ice), bg: '#e8f8ff', fg: '#12507a' });
  if (b.locked) badges.push({ icon: 'lock', bg: '#ffc93c', fg: '#3a2500' });
  if (b.key) badges.push({ icon: 'key', bg: '#fff', fg: '#c28a00' });
  if (b.bomb !== undefined) badges.push({ icon: 'bomb', text: String(b.bomb), bg: b.bomb <= 3 ? '#e23a5e' : '#231b4d', fg: '#fff' });
  if (b.axis) badges.push({ icon: b.axis === 'h' ? 'arrowsH' : 'arrowsV', bg: 'rgba(30,20,70,.55)', fg: '#fff' });
  badges.forEach((badge, n) => {
    let [x, y] = center(n);
    // Single-cell blocks place extra badges side by side.
    if (b.cells.length <= n) x += cell * 0.22 * (n % 2 ? 1 : -1);
    const r = cell * 0.34;
    c.fillStyle = badge.bg;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    drawIcon(c, badge.icon, x, y - (badge.text ? r * 0.28 : 0), r * (badge.text ? 1.05 : 1.45), badge.fg);
    if (badge.text) {
      c.fillStyle = badge.fg; c.font = `900 ${Math.round(r * 0.85)}px system-ui`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(badge.text, x, y + r * 0.56);
    }
  });
}

/** Pulsing ring around the gate a hint points at; drawn live over the cached board. */
export function drawGateGlow(c: CanvasRenderingContext2D, s: BoardState, l: Layout, g: Gate, time: number): void {
  const r = gateRect(s, l, g), grow = 4 + Math.sin(time * 8) * 2;
  c.strokeStyle = '#fff'; c.lineWidth = 3;
  roundRect(c, r.x - grow, r.y - grow, r.w + grow * 2, r.h + grow * 2, l.frame * 0.6); c.stroke();
}
