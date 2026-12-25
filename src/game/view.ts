/** Canvas view of a Session: dragging, animation, particles, tutorial hand. */
import { axisAllows, DIRS, exitAt, gateOpen, group, groupFits, movable, moveGroup, occupancy } from '../core/board.js';
import type { Block, Gate, Side } from '../core/types.js';
import { buzz, sfx } from '../audio.js';
import { drawIcon } from '../ui/icons.js';
import { save } from '../data/save.js';
import { burst, stepParticles, type Particle } from './effects.js';
import { animated, Sprites } from './cache.js';
import { drawGateGlow, gateRect, layoutFor, PALETTE, type Layout } from './renderer.js';
import type { Exit, Session } from './session.js';

interface Leaving { block: Block; side: Side; t: number; }
interface Floater { x: number; y: number; text: string; life: number; }

export interface ViewHooks {
  exit(e: Exit): void;
  moveEnd(exited: boolean): void;
  blocked(reason: 'ice' | 'lock' | 'shutter'): void;
  target(block: Block): void;
  timeUp(): void;
  frame(): void;
}

export class BoardView {
  targeting = false;
  locked = false;
  tutorial = false;
  /** Board colours of the level theme. */
  tone?: [string, string];
  private hint: { id: string; x: number; y: number; gate?: Gate; until: number } | null = null;
  private layout: Layout = { cell: 1, x: 0, y: 0, frame: 0 };
  private ctx: CanvasRenderingContext2D;
  private shown = new Map<string, { x: number; y: number }>();
  private particles: Particle[] = [];
  private leaving: Leaving[] = [];
  private floaters: Floater[] = [];
  private drag: { block: Block; dx: number; dy: number; px: number; py: number; moved: boolean; pointer: number } | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private shake = 0;
  private appear = 0;
  private sprites = new Sprites();
  private drawn = '';
  private drawnAt = 0;

  constructor(private canvas: HTMLCanvasElement, private session: Session, private hooks: ViewHooks) {
    this.ctx = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy(): void { cancelAnimationFrame(this.raf); }

  newBoard(): void { this.sprites.clear(); this.shown.clear(); this.hint = null; this.appear = 0; this.drag = null; }

  showHint(m: { id: string; x: number; y: number; gate?: Gate }): void { this.hint = { ...m, until: this.time + 4 }; }

  private point(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private down = (e: PointerEvent): void => {
    if (this.locked || this.session.over || this.drag) return;
    const [px, py] = this.point(e);
    const { cell, x, y } = this.layout;
    const gx = Math.floor((px - x) / cell), gy = Math.floor((py - y) / cell);
    const block = this.session.state.blocks.find(b => b.cells.some(([i, j]) => b.x + i === gx && b.y + j === gy));
    if (!block) {
      // Tapping a closed shutter waits one move, so a board can never jam shut.
      const s = this.session.state;
      const shut = s.gates.find(g => {
        const r = gateRect(s, this.layout, g);
        return !gateOpen(s, g) && px >= r.x - 12 && px <= r.x + r.w + 12 && py >= r.y - 12 && py <= r.y + r.h + 12;
      });
      if (shut) { this.session.started = true; sfx('tick'); this.hooks.blocked('shutter'); this.hooks.moveEnd(false); }
      return;
    }
    if (this.targeting) { this.targeting = false; this.hooks.target(block); return; }
    if (!movable(this.session.state, block)) {
      this.shake = 0.25; sfx('deny'); buzz(30);
      this.hooks.blocked(group(this.session.state, block).some(m => m.locked) ? 'lock' : 'ice');
      return;
    }
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { block, dx: px - (x + block.x * cell), dy: py - (y + block.y * cell), px, py, moved: false, pointer: e.pointerId };
    this.session.started = true;
    sfx('pick'); buzz(8);
  };

  private move = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer) return;
    [d.px, d.py] = this.point(e);
    this.follow();
  };

  /** Desired grid position of the dragged block, in fractional cells. */
  private desired(): [number, number] {
    const d = this.drag!, { cell, x, y } = this.layout;
    return [(d.px - d.dx - x) / cell, (d.py - d.dy - y) / cell];
  }

  private follow(): void {
    const d = this.drag!, b = d.block, s = this.session.state;
    const occ = occupancy(s, group(s, b));
    for (let guard = 0; guard < 30; guard++) {
      const [tx, ty] = this.desired();
      const ex = tx - b.x, ey = ty - b.y;
      const tries: [number, number, number][] = [[Math.sign(ex), 0, Math.abs(ex)], [0, Math.sign(ey), Math.abs(ey)]];
      tries.sort((p, q) => q[2] - p[2]);
      const step = tries.find(([sx, sy, amount]) => amount > 0.5 && axisAllows(s, b, sx, sy) && groupFits(s, b, b.x + sx, b.y + sy, occ));
      if (!step) break;
      moveGroup(s, b, b.x + step[0], b.y + step[1]);
      d.moved = true;
      sfx('tick');
      const e = exitAt(s, b, b.x, b.y, false, occ);
      if (e) { this.release(e.member, e.gate); return; }
    }
    // Already flush against a gate: pushing outward releases it.
    const [tx, ty] = this.desired();
    for (const gate of s.gates) {
      const [gx, gy] = DIRS[gate.side];
      if ((tx - b.x) * gx + (ty - b.y) * gy <= 0.3 || !gateOpen(s, gate)) continue;
      const e = exitAt({ ...s, gates: [gate] }, b, b.x, b.y, true, occ);
      if (e) { this.release(e.member, gate); return; }
    }
  }

  private release(b: Block, gate: Gate): void {
    this.drag = null;
    this.animateExit(this.session.exit(b, gate));
    this.hooks.moveEnd(true);
  }

  private up = (e: PointerEvent): void => {
    if (!this.drag || e.pointerId !== this.drag.pointer) return;
    const moved = this.drag.moved;
    this.drag = null;
    if (moved) { this.hint = null; this.hooks.moveEnd(false); }
  };

  animateExit(e: Exit): void {
    this.hint = null;
    this.tutorial = this.tutorial && this.session.state.blocks.length > 0;
    this.leaving.push({ block: e.block, side: e.gate.side, t: 0 });
    const r = gateRect(this.session.state, this.layout, e.gate);
    const [face, , light] = PALETTE[e.block.color];
    const [dx, dy] = DIRS[e.gate.side];
    this.particles.push(...burst(save.fx, { ...r, dx, dy, face, light }));
    this.floaters.push({ x: r.x + r.w / 2 - dx * this.layout.cell, y: r.y + r.h / 2 - dy * this.layout.cell, text: `+${e.points}`, life: 1 });
    this.shake = 0.18;
    sfx('exit', e.combo - 1); buzz(e.combo > 1 ? [20, 30, 30] : 22);
    this.hooks.exit(e);
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.time += dt;
    this.appear = Math.min(1, this.appear + dt * 2.5);
    if (!this.locked && this.session.tick(dt)) { this.drag = null; this.hooks.timeUp(); }
    this.draw(dt);
    this.hooks.frame();
    this.raf = requestAnimationFrame(this.loop);
  };

  private draw(dt: number): void {
    const c = this.ctx, s = this.session.state;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    }
    this.layout = layoutFor(s, W, H);
    const { cell, x, y } = this.layout;
    const hint = this.hint && this.hint.until > this.time ? this.hint : null;
    if (this.idle(hint !== null, W, H, dpr)) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      c.translate((Math.random() - 0.5) * this.shake * 24, (Math.random() - 0.5) * this.shake * 24);
    }
    this.sprites.begin();
    this.sprites.drawBoard(c, s, this.layout, W, H, dpr, this.tone);
    if (hint?.gate) drawGateGlow(c, s, this.layout, hint.gate, this.time);

    const lead = this.drag?.block;
    const held = lead ? group(s, lead) : [];
    let leanX = 0, leanY = 0;
    if (lead) {
      // Let the block follow the finger between cells, further when the way is clear.
      const occ = occupancy(s, held), [wx, wy] = this.desired();
      const lean = (e: number, sx: number, sy: number) => {
        const max = axisAllows(s, lead, sx, sy) ? (groupFits(s, lead, lead.x + sx, lead.y + sy, occ) ? 0.5 : 0.07) : 0;
        return Math.sign(e) * Math.min(Math.abs(e), max);
      };
      leanX = lean(wx - lead.x, Math.sign(wx - lead.x), 0);
      leanY = lean(wy - lead.y, 0, Math.sign(wy - lead.y));
    }

    s.blocks.forEach((b, i) => {
      let p = this.shown.get(b.id);
      if (!p) this.shown.set(b.id, (p = { x: b.x, y: b.y }));
      const dragged = held.includes(b);
      const tx = b.x + (dragged ? leanX : 0), ty = b.y + (dragged ? leanY : 0);
      // A held block sticks to the finger; others glide into place.
      const k = 1 - Math.exp(-dt * (dragged ? 60 : 26));
      p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
      if (Math.abs(tx - p.x) + Math.abs(ty - p.y) < 0.004) { p.x = tx; p.y = ty; }
      const pop = Math.max(0, Math.min(1, this.appear * 2 - i * 0.07));
      c.globalAlpha = pop;
      this.sprites.drawBlock(c, b, x + p.x * cell, y + p.y * cell - (1 - pop) * 30, cell, dpr, dragged, this.targeting || hint?.id === b.id, save.skin, this.time);
      c.globalAlpha = 1;
    });

    this.drawChains();

    if (hint && !hint.gate) {
      const b = s.blocks.find(o => o.id === hint.id);
      if (b) { c.globalAlpha = 0.35 + Math.sin(this.time * 6) * 0.15; this.sprites.drawBlock(c, b, x + hint.x * cell, y + hint.y * cell, cell, dpr, false, false, save.skin, this.time); c.globalAlpha = 1; }
    }

    this.leaving = this.leaving.filter(l => (l.t += dt * 3) < 1);
    for (const l of this.leaving) {
      const [dx, dy] = DIRS[l.side], dist = l.t * l.t * cell * Math.max(s.w, s.h);
      c.save();
      c.beginPath(); c.rect(x, y - cell * 0.2, s.w * cell, s.h * cell + cell * 0.2); c.clip();
      this.sprites.drawBlock(c, l.block, x + l.block.x * cell + dx * dist, y + l.block.y * cell + dy * dist, cell, dpr, true, false, save.skin, this.time);
      c.restore();
    }

    this.particles = stepParticles(c, this.particles, dt);

    this.floaters = this.floaters.filter(f => (f.life -= dt) > 0);
    c.textAlign = 'center';
    c.font = '900 22px system-ui';
    for (const f of this.floaters) {
      c.globalAlpha = Math.min(1, f.life * 2);
      c.lineWidth = 5; c.strokeStyle = '#1a1440'; c.fillStyle = '#fff';
      const fx = Math.max(32, Math.min(W - 32, f.x)), fy = f.y - (1 - f.life) * 46;
      c.strokeText(f.text, fx, fy); c.fillText(f.text, fx, fy);
      c.globalAlpha = 1;
    }
    if (this.tutorial && !this.drag && !this.locked) this.drawHand();
  }

  /** True when the picture on screen is still right, so the frame can be skipped. */
  private idle(hinting: boolean, W: number, H: number, dpr: number): boolean {
    const s = this.session.state;
    const key = [W, H, dpr, s.moves, this.targeting, save.skin, s.blocks.map(b => [b.id, b.color, b.x, b.y, b.ice, b.locked, b.bomb])].join();
    const moving = hinting || !!this.drag || this.particles.length > 0 || this.leaving.length > 0 || this.floaters.length > 0
      || this.shake > 0 || this.appear < 1 || (this.tutorial && !this.locked)
      || s.blocks.some(b => { const p = this.shown.get(b.id); return !p || p.x !== b.x || p.y !== b.y; });
    // Moving skins still tick along at a gentle rate while nothing else happens.
    const skinTick = animated(save.skin) && save.settings.animate && this.time - this.drawnAt > 0.05;
    if (!moving && !skinTick && key === this.drawn) return true;
    // One more frame is drawn after movement stops, to clear what was left behind.
    this.drawn = moving ? '' : key;
    this.drawnAt = this.time;
    return false;
  }

  /** A chain between the closest cells of two linked blocks. */
  private drawChains(): void {
    const c = this.ctx, s = this.session.state, { cell, x, y } = this.layout;
    for (const b of s.blocks) {
      const o = b.link && b.link > b.id ? s.blocks.find(n => n.id === b.link) : undefined;
      const p = this.shown.get(b.id), q = o && this.shown.get(o.id);
      if (!o || !p || !q) continue;
      let best: [number, number, number, number] | undefined, dist = Infinity;
      for (const [ai, aj] of b.cells) for (const [bi, bj] of o.cells) {
        const d = Math.hypot(p.x + ai - q.x - bi, p.y + aj - q.y - bj);
        if (d < dist) { dist = d; best = [x + (p.x + ai + 0.5) * cell, y + (p.y + aj + 0.4) * cell, x + (q.x + bi + 0.5) * cell, y + (q.y + bj + 0.4) * cell]; }
      }
      const [x1, y1, x2, y2] = best!;
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = '#1a1440'; c.lineWidth = cell * 0.18;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.strokeStyle = '#e8e4ff'; c.lineWidth = cell * 0.09; c.setLineDash([cell * 0.12, cell * 0.14]);
      c.stroke();
      c.restore();
      drawIcon(c, 'link', (x1 + x2) / 2, (y1 + y2) / 2, cell * 0.4, '#fff');
    }
  }

  private handPlan: { key: string; id: string; x: number; y: number; gate?: Gate } | null = null;

  private drawHand(): void {
    const s = this.session.state;
    const key = s.blocks.map(b => b.id + b.color + b.x + ',' + b.y).join();
    if (this.handPlan?.key !== key) {
      const m = this.session.hint();
      this.handPlan = m ? { key, ...m } : null;
    }
    const plan = this.handPlan, b = plan && s.blocks.find(o => o.id === plan.id);
    if (!plan || !b) return;
    const { cell, x, y } = this.layout;
    let [dx, dy] = [plan.x - b.x, plan.y - b.y];
    if (plan.gate) { dx += DIRS[plan.gate.side][0]; dy += DIRS[plan.gate.side][1]; }
    const k = Math.min(1, ((this.time * 0.7) % 1) * 1.4);
    const hx = x + (b.x + b.cells[0]![0] + 0.5 + dx * k) * cell;
    const hy = y + (b.y + b.cells[0]![1] + 0.5 + dy * k) * cell;
    drawIcon(this.ctx, 'pointer', hx, hy + cell * 0.5, cell * 0.95, '#fff');
  }
}
