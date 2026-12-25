import { gateOpen } from '../core/board.js';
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
/** A symbol per colour helps colour-blind players. */
export const SYMBOL: Record<ColorId, IconName> = {
  red: 'dot', blue: 'diamond', green: 'triangle', yellow: 'star', purple: 'square', orange: 'plus', cyan: 'heart', pink: 'flower',
};

export interface Layout { cell: number; x: number; y: number; frame: number; }

export function layoutFor(s: BoardState, width: number, height: number): Layout {
  const cell = Math.floor(Math.min(width / (s.w + 0.9), height / (s.h + 0.9), 84));
  return { cell, frame: cell * 0.36, x: (width - cell * s.w) / 2, y: (height - cell * s.h) / 2 };
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

export function drawBoard(c: CanvasRenderingContext2D, s: BoardState, l: Layout, tone?: [string, string]): void {
  const { cell, frame, x, y } = l, W = s.w * cell, H = s.h * cell;
  const box = (grow: number, dy: number, color: string | CanvasGradient) => {
    c.fillStyle = color;
    roundRect(c, x - frame - grow, y - frame - grow + dy, W + (frame + grow) * 2, H + (frame + grow) * 2, frame + grow); c.fill();
  };
  box(5, 11, 'rgba(8,4,28,.18)'); box(2, 8, 'rgba(8,4,28,.3)');
  box(0, 5, '#171238');
  box(0, 0, tone?.[0] ?? '#4a3f8f');
  const gloss = c.createLinearGradient(0, y - frame, 0, y + H + frame);
  gloss.addColorStop(0, 'rgba(255,255,255,.26)'); gloss.addColorStop(0.3, 'rgba(255,255,255,.04)'); gloss.addColorStop(1, 'rgba(0,0,0,.24)');
  box(0, 0, gloss);
  c.fillStyle = 'rgba(8,4,28,.4)';
  roundRect(c, x - 4, y - 4, W + 8, H + 8, cell * 0.16); c.fill();
  c.fillStyle = tone?.[1] ?? '#241d52';
  roundRect(c, x - 1, y - 1, W + 2, H + 2, cell * 0.12); c.fill();
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    c.fillStyle = tone ? ((i + j) % 2 ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.11)') : (i + j) % 2 ? '#2a2260' : '#2e266a';
    roundRect(c, x + i * cell + 1.5, y + j * cell + 1.5, cell - 3, cell - 3, cell * 0.14); c.fill();
    if (s.walls.has(j * s.w + i)) drawWall(c, x + i * cell, y + j * cell, cell);
  }
  for (const g of s.gates) drawGate(c, s, l, g);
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
  const { cell, frame, x, y } = l;
  const along = g.at * cell + 3, length = g.len * cell - 6, t = frame * 0.92;
  if (g.side === 'top') return { x: x + along, y: y - t, w: length, h: t };
  if (g.side === 'bottom') return { x: x + along, y: y + s.h * cell, w: length, h: t };
  if (g.side === 'left') return { x: x - t, y: y + along, w: t, h: length };
  return { x: x + s.w * cell, y: y + along, w: t, h: length };
}

function drawGate(c: CanvasRenderingContext2D, s: BoardState, l: Layout, g: Gate): void {
  const r = gateRect(s, l, g), [face, side, light] = PALETTE[g.color];
  const open = gateOpen(s, g), mx = r.x + r.w / 2, my = r.y + r.h / 2;
  c.save();
  if (open) {
    c.globalAlpha = 0.3; c.fillStyle = face;
    roundRect(c, r.x - 3, r.y - 3, r.w + 6, r.h + 6, l.frame * 0.55); c.fill();
    c.globalAlpha = 1;
  }
  c.fillStyle = side;
  roundRect(c, r.x, r.y, r.w, r.h, l.frame * 0.4); c.fill();
  c.fillStyle = open ? face : '#55507a';
  roundRect(c, r.x + 2, r.y + 2, r.w - 4, r.h - 4, l.frame * 0.3); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)';
  if (r.w > r.h) roundRect(c, r.x + 5, r.y + 4, r.w - 10, r.h * 0.2, r.h * 0.1);
  else roundRect(c, r.x + 4, r.y + 5, r.w * 0.2, r.h - 10, r.w * 0.1);
  c.fill();
  if (!open) {
    c.save();
    roundRect(c, r.x + 2, r.y + 2, r.w - 4, r.h - 4, l.frame * 0.3); c.clip();
    c.strokeStyle = '#2e2a4d'; c.lineWidth = 4;
    for (let d = -r.h; d < r.w; d += 11) { c.beginPath(); c.moveTo(r.x + d, r.y + r.h); c.lineTo(r.x + d + r.h, r.y); c.stroke(); }
    c.restore();
  }
  drawIcon(c, SYMBOL[g.color], mx, my, l.frame * 0.72, open ? '#fff' : face);
  if (g.shutter) {
    // Moves left before the shutter flips.
    const left = g.shutter - (s.moves % g.shutter);
    const bx = mx + (r.w > r.h ? r.w * 0.32 : 0), by = my + (r.w > r.h ? 0 : r.h * 0.32);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, l.frame * 0.42, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a2260'; c.font = `900 ${Math.round(l.frame * 0.62)}px system-ui`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(left), bx, by + 1);
  }
  c.restore();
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
    c.globalAlpha = 0.65;
    drawIcon(c, SYMBOL[b.inner ?? b.color], x + cell / 2, y + cell * 0.56, cell * 0.3, b.inner ? '#fff' : light);
    c.globalAlpha = 1;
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
