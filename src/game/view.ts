/** Canvas view of a Session: dragging, animation, particles, tutorial hand. */
import { axisAllows, DIRS, exitAt, gateOpen, group, groupFits, movable, moveGroup, occupancy } from '../core/board.js';
import type { Block, Gate } from '../core/types.js';
import { buzz, sfx } from '../audio.js';
import { drawIcon } from '../ui/icons.js';
import { save } from '../data/save.js';
import { burst, stepParticles, type Particle } from './effects.js';
import { animated, Sprites } from './cache.js';
import { clipBoard, drawGate, drawGateGlow, gateRect, layoutFor, PALETTE, type Layout } from './renderer.js';
import { gateLine } from '../core/shapes.js';
import type { Exit, Session } from './session.js';

/** A block on its way out: from where it was drawn, into its door (or popping in place). */
interface Leaving { block: Block; gate: Gate; x: number; y: number; sucked: boolean; t: number; }
/** Seconds: the door opens, then the block is pulled in. */
const EXIT_OPEN = 0.13, EXIT_PULL = 0.3, EXIT_END = 0.62;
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
  /** Steps still to be drawn, so a block follows its real route and never cuts a corner. */
  private trails = new Map<string, [number, number][]>();
  private doors = new Map<Gate, number>();
  private landed = new Map<string, number>();

  constructor(private canvas: HTMLCanvasElement, private session: Session, private hooks: ViewHooks) {
    this.ctx = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy(): void { cancelAnimationFrame(this.raf); }

  newBoard(): void { this.sprites.clear(); this.shown.clear(); this.trails.clear(); this.doors.clear(); this.leaving = []; this.hint = null; this.appear = 0; this.drag = null; }

  /** After an undo: blocks jump back instead of gliding across the board. */
  restored(): void { this.shown.clear(); this.trails.clear(); this.hint = null; this.drawn = ''; this.appear = 1; }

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
    this.session.remember();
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
      for (const m of group(s, b)) {
        let trail = this.trails.get(m.id);
        if (!trail) this.trails.set(m.id, (trail = []));
        trail.push([m.x, m.y]);
      }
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
    for (const m of group(this.session.state, this.drag.block)) if (moved) this.landed.set(m.id, 0.22);
    this.drag = null;
    if (moved) { this.hint = null; this.hooks.moveEnd(false); }
  };

  animateExit(e: Exit): void {
    this.hint = null;
    this.tutorial = this.tutorial && this.session.state.blocks.length > 0;
    const s = this.session.state, g = e.gate, line = gateLine(s, g), flat = g.side === 'top' || g.side === 'bottom';
    const along = e.block.cells.map(c => flat ? e.block.y + c[1] : e.block.x + c[0]);
    // Boosters remove blocks from anywhere: those pop where they are.
    const sucked = g.side === 'top' || g.side === 'left' ? Math.min(...along) === line : Math.max(...along) + 1 === line;
    const from = this.shown.get(e.block.id) ?? e.block;
    this.leaving.push({ block: e.block, gate: g, x: from.x, y: from.y, sucked, t: 0 });
    this.trails.delete(e.block.id);
    const r = gateRect(this.session.state, this.layout, e.gate);
    const [face, , light] = PALETTE[e.block.color];
    const [dx, dy] = DIRS[e.gate.side];
    // Sparks spray back over the board, so nothing flies off its edge.
    this.particles.push(...burst(save.fx, { ...r, dx: -dx, dy: -dy, face, light }));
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
    for (const g of s.gates) {
      // Doors peek open while their colour is held, and open fully for an exit.
      const want = this.leaving.some(l => l.gate === g && l.sucked && l.t < EXIT_OPEN + EXIT_PULL) ? 1
        : this.drag && this.drag.block.color === g.color && gateOpen(s, g) ? 0.28 : 0;
      const now = this.doors.get(g) ?? 0, next = now + Math.max(-dt * 4, Math.min(dt * 8, want - now));
      this.doors.set(g, next);
      drawGate(c, s, this.layout, g, next, !gateOpen(s, g));
    }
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

    c.save();
    clipBoard(c, s, this.layout);
    s.blocks.forEach((b, i) => {
      let p = this.shown.get(b.id);
      if (!p) this.shown.set(b.id, (p = { x: b.x, y: b.y }));
      const dragged = held.includes(b), trail = this.trails.get(b.id);
      if (trail?.length) {
        let budget = dt * (16 + trail.length * 12);
        while (trail.length && budget > 0) {
          const [nx, ny] = trail[0]!, far = Math.hypot(nx - p.x, ny - p.y);
          if (far <= budget) { p.x = nx; p.y = ny; budget -= far; trail.shift(); }
          else { p.x += (nx - p.x) / far * budget; p.y += (ny - p.y) / far * budget; budget = 0; }
        }
      } else {
        const tx = b.x + (dragged ? leanX : 0), ty = b.y + (dragged ? leanY : 0);
        // A held block sticks to the finger; others glide into place.
        const k = 1 - Math.exp(-dt * (dragged ? 60 : 26));
        p.x += (tx - p.x) * k; p.y += (ty - p.y) * k;
        if (Math.abs(tx - p.x) + Math.abs(ty - p.y) < 0.004) { p.x = tx; p.y = ty; }
      }
      const pop = Math.max(0, Math.min(1, this.appear * 2 - i * 0.07));
      // A soft bounce when a block is let go.
      const rest = Math.max(0, (this.landed.get(b.id) ?? 0) - dt);
      if (rest > 0) this.landed.set(b.id, rest); else this.landed.delete(b.id);
      const bounce = rest > 0 ? Math.sin((1 - rest / 0.22) * Math.PI * 2) * rest * 0.35 : 0;
      c.save();
      c.globalAlpha = pop;
      if (bounce) {
        const cx = x + (p.x + (Math.max(...b.cells.map(k => k[0])) + 1) / 2) * cell, cy = y + (p.y + (Math.max(...b.cells.map(k => k[1])) + 1) / 2) * cell;
        c.translate(cx, cy); c.scale(1 + bounce, 1 - bounce); c.translate(-cx, -cy);
      }
      this.sprites.drawBlock(c, b, x + p.x * cell, y + p.y * cell - (1 - pop) * 30, cell, dpr, dragged, this.targeting || hint?.id === b.id, save.skin, this.time);
      c.restore();
    });
    c.restore();

    this.drawChains();

    if (hint && !hint.gate) {
      const b = s.blocks.find(o => o.id === hint.id);
      if (b) { c.globalAlpha = 0.35 + Math.sin(this.time * 6) * 0.15; this.sprites.drawBlock(c, b, x + hint.x * cell, y + hint.y * cell, cell, dpr, false, false, save.skin, this.time); c.globalAlpha = 1; }
    }

    this.leaving = this.leaving.filter(l => (l.t += dt) < EXIT_END);
    for (const l of this.leaving) this.drawLeaving(l, dpr);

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

  /** The block shrinks as its door swallows it; nothing is ever drawn outside the board. */
  private drawLeaving(l: Leaving, dpr: number): void {
    const c = this.ctx, s = this.session.state, { cell, x, y } = this.layout, b = l.block, g = l.gate;
    const k = Math.min(1, Math.max(0, l.t - (l.sucked ? EXIT_OPEN : 0)) / EXIT_PULL), pull = k * k;
    if (k >= 1) return;
    const cols = Math.max(...b.cells.map(a => a[0])) + 1, rows = Math.max(...b.cells.map(a => a[1])) + 1;
    const cx = x + (l.x + cols / 2) * cell, cy = y + (l.y + rows / 2) * cell;
    c.save();
    clipBoard(c, s, this.layout);
    let tx = cx, ty = cy, sx = 1 - pull, sy = 1 - pull;
    if (l.sucked) {
      const r = gateRect(s, this.layout, g), flat = g.side === 'top' || g.side === 'bottom';
      const dir = g.side === 'top' || g.side === 'left' ? -1 : 1, line = (flat ? y : x) + gateLine(s, g) * cell;
      const lip = line + dir * cell * 0.12;
      c.beginPath();
      if (flat) c.rect(0, dir < 0 ? lip : 0, 4000, dir < 0 ? 4000 : lip);
      else c.rect(dir < 0 ? lip : 0, 0, dir < 0 ? 4000 : lip, 4000);
      c.clip();
      tx = cx + (r.x + r.w / 2 - cx) * pull; ty = cy + (r.y + r.h / 2 - cy) * pull;
      const along = 1 - pull * 0.9, across = 1 - Math.min(1, k * 1.25) * 0.72;
      sx = flat ? across : along; sy = flat ? along : across;
    }
    c.translate(tx, ty); c.scale(sx, sy);
    this.sprites.drawBlock(c, b, -cols * cell / 2, -rows * cell / 2, cell, dpr, true, false, save.skin, this.time);
    c.restore();
  }

  /** True when the picture on screen is still right, so the frame can be skipped. */
  private idle(hinting: boolean, W: number, H: number, dpr: number): boolean {
    const s = this.session.state;
    const key = [W, H, dpr, s.moves, s.blocks.length, this.targeting, save.skin, s.blocks.map(b => [b.id, b.color, b.x, b.y, b.ice, b.locked, b.bomb])].join();
    const moving = hinting || !!this.drag || this.particles.length > 0 || this.leaving.length > 0 || this.floaters.length > 0
      || this.shake > 0 || this.appear < 1 || this.landed.size > 0
      || s.gates.some(g => (this.doors.get(g) ?? 0) > 0) || (this.tutorial && !this.locked)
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
