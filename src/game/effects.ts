/** Particles thrown when a block leaves through its gate. */
import { drawIcon } from '../ui/icons.js';

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; size: number; color: string; spin: number; gravity: number; kind: string; }

export interface Burst { x: number; y: number; w: number; h: number; dx: number; dy: number; face: string; light: string; }

export function burst(fx: string, b: Burst): Particle[] {
  const out: Particle[] = [];
  const add = (p: Partial<Particle> = {}) => {
    const spread = 60 + Math.random() * 220;
    out.push({
      x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h,
      vx: b.dx * spread + (Math.random() - 0.5) * 180, vy: b.dy * spread + (Math.random() - 0.5) * 180,
      life: 0.5 + Math.random() * 0.6, size: 3 + Math.random() * 6, color: Math.random() < 0.3 ? b.light : b.face,
      spin: Math.random() * 6, gravity: 260, kind: fx, ...p,
    });
  };
  const many = (n: number, p: () => Partial<Particle> = () => ({})) => { for (let i = 0; i < n; i++) add(p()); };
  const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]!;
  switch (fx) {
    case 'confetti': many(50, () => ({ color: pick(['#ff4d6d', '#3d8bff', '#35d07f', '#ffc93c', '#9b6bff']), gravity: 200, life: 0.8 + Math.random() * 0.6 })); break;
    case 'bubbles': many(26, () => ({ gravity: -240, size: 5 + Math.random() * 9 })); break;
    case 'stars': many(22, () => ({ color: pick(['#ffd24a', '#fff3b8', b.light]), size: 9 + Math.random() * 10 })); break;
    case 'hearts': many(20, () => ({ color: pick(['#ff4d6d', '#ff8ca0', '#ff6fd1']), gravity: -90, size: 9 + Math.random() * 10 })); break;
    case 'petals': many(30, () => ({ color: pick(['#ffc1dd', '#ffd9ea', '#ff9ac8']), gravity: 90, life: 0.9 + Math.random() * 0.7 })); break;
    case 'snow': many(28, () => ({ color: '#eaf8ff', gravity: 60, size: 6 + Math.random() * 9, life: 0.9 + Math.random() * 0.6 })); break;
    case 'splash': many(55, () => ({ color: pick(['#8fe0ff', '#35b6ff', '#d8f5ff']), gravity: 620, size: 3 + Math.random() * 5 })); break;
    case 'flames': many(55, () => ({ color: pick(['#ff5a00', '#ffa000', '#ffe066']), gravity: -420, size: 5 + Math.random() * 9, life: 0.35 + Math.random() * 0.5 })); break;
    case 'lightning': many(14, () => ({ color: pick(['#ffffff', '#9ee8ff', '#ffe95c']), gravity: 0, size: 14 + Math.random() * 16, life: 0.2 + Math.random() * 0.3 })); break;
    case 'coins': many(24, () => ({ gravity: 700, size: 10 + Math.random() * 6, vy: -150 - Math.random() * 220 })); break;
    case 'fireworks':
      for (let k = 0; k < 3; k++) {
        const color = pick(['#ff4d6d', '#ffd24a', '#35d07f', '#22d3ee', '#ff6fd1']);
        const cx = b.x + Math.random() * b.w + (b.dx || Math.random() - 0.5) * 60 * k, cy = b.y + Math.random() * b.h + (b.dy || Math.random() - 0.5) * 60 * k;
        for (let i = 0; i < 20; i++) add({ x: cx, y: cy, vx: Math.cos(i * 0.314) * (110 + k * 45), vy: Math.sin(i * 0.314) * (110 + k * 45), color, gravity: 140, size: 4, life: 0.55 + k * 0.2 });
      }
      break;
    default: many(36);
  }
  return out;
}

/** Moves the particles on and drops the dead ones. */
export function stepParticles(c: CanvasRenderingContext2D, list: Particle[], dt: number): Particle[] {
  const alive = list.filter(p => (p.life -= dt) > 0);
  for (const p of alive) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.spin += dt * 8;
    const s = p.size;
    c.save();
    c.globalAlpha = Math.min(1, p.life * 2);
    c.translate(p.x, p.y);
    c.fillStyle = c.strokeStyle = p.color;
    switch (p.kind) {
      case 'bubbles': c.lineWidth = 1.8; c.beginPath(); c.arc(0, 0, s, 0, 7); c.stroke(); c.globalAlpha *= 0.25; c.fill(); break;
      case 'splash': c.rotate(Math.atan2(p.vy, p.vx)); c.beginPath(); c.ellipse(0, 0, s * 1.6, s * 0.6, 0, 0, 7); c.fill(); break;
      case 'flames': c.globalCompositeOperation = 'lighter'; c.beginPath(); c.arc(0, 0, s * Math.min(1, p.life * 2), 0, 7); c.fill(); break;
      case 'petals': c.rotate(p.spin * 0.5); c.beginPath(); c.ellipse(0, 0, s, s * 0.55, 0, 0, 7); c.fill(); break;
      case 'lightning':
        c.rotate(Math.atan2(p.vy, p.vx)); c.lineWidth = 3; c.shadowColor = p.color; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 0.3, -s * 0.45); c.lineTo(s * 0.2, s * 0.3); c.lineTo(s, 0); c.stroke(); break;
      case 'stars': c.rotate(p.spin * 0.4); drawIcon(c, 'star', 0, 0, s * 1.6, p.color); break;
      case 'hearts': drawIcon(c, 'heart', 0, 0, s * 1.5, p.color); break;
      case 'snow': c.rotate(p.spin * 0.2); drawIcon(c, 'snow', 0, 0, s * 1.6, p.color); break;
      case 'coins': c.scale(Math.abs(Math.cos(p.spin)) * 0.85 + 0.15, 1); c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.strokeStyle = '#c98500'; c.lineWidth = 2; c.stroke(); break;
      default: c.rotate(p.spin); c.fillRect(-s / 2, -s / 2, s, p.kind === 'confetti' ? s * 0.55 : s);
    }
    c.restore();
  }
  return alive;
}
