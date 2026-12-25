/** Painters for block skins. Each draws over one cell; the caller clips to the block shape, and the block colour stays readable. */
type Painter = (c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, seed: number, face: string) => void;

const TAU = Math.PI * 2;
const rand = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill();
};
const line = (c: CanvasRenderingContext2D, pts: number[], color: string, width: number) => {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
  c.stroke();
};
const fade = (c: CanvasRenderingContext2D, x: number, y: number, s: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(x, y, x, y + s);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g; c.fillRect(x, y, s, s);
};
const wave = (c: CanvasRenderingContext2D, x: number, y: number, s: number, level: number, amp: number, t: number, color: string) => {
  c.fillStyle = color; c.beginPath(); c.moveTo(x, y + s);
  for (let i = 0; i <= 8; i++) c.lineTo(x + s * i / 8, y + s * level + Math.sin(t + i * 0.8) * s * amp);
  c.lineTo(x + s, y + s); c.fill();
};
const flame = (c: CanvasRenderingContext2D, cx: number, base: number, w: number, h: number, color: string) => {
  c.fillStyle = color; c.beginPath(); c.moveTo(cx - w, base);
  c.quadraticCurveTo(cx - w * 0.6, base - h * 0.5, cx, base - h);
  c.quadraticCurveTo(cx + w * 0.6, base - h * 0.5, cx + w, base); c.fill();
};

export const PAINT: Record<string, Painter> = {
  jelly(c, x, y, s, t, n) {
    const k = Math.sin(t * 2 + n) * s * 0.03;
    fade(c, x, y, s, [[0, 'rgba(255,255,255,.55)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,.3)']]);
    dot(c, x + s * 0.27 + k, y + s * 0.25, s * 0.1, 'rgba(255,255,255,.85)');
    dot(c, x + s * 0.74, y + s * 0.73 - k, s * 0.05, 'rgba(255,255,255,.7)');
  },
  candy(c, x, y, s) {
    for (let d = -s; d < s; d += s * 0.34) line(c, [x + d, y + s, x + d + s, y], 'rgba(255,255,255,.42)', s * 0.11);
  },
  wood(c, x, y, s, _t, n) {
    c.fillStyle = 'rgba(120,70,20,.28)'; c.fillRect(x, y, s, s);
    for (let i = 0; i < 4; i++) {
      const yy = y + s * (0.14 + i * 0.25), k = (rand(n + i) - 0.5) * s * 0.2;
      line(c, [x, yy, x + s * 0.35, yy + k, x + s * 0.7, yy - k / 2, x + s, yy], 'rgba(70,35,5,.45)', s * 0.035);
    }
    dot(c, x + s * (0.2 + rand(n) * 0.6), y + s * 0.4, s * 0.055, 'rgba(70,35,5,.5)');
  },
  brick(c, x, y, s) {
    for (let r = 0; r <= 3; r++) {
      const yy = y + s * r / 3;
      line(c, [x, yy, x + s, yy], 'rgba(255,255,255,.4)', s * 0.035);
      const off = r % 2 ? 0.25 : 0.6;
      line(c, [x + s * off, yy, x + s * off, yy + s / 3], 'rgba(255,255,255,.4)', s * 0.035);
    }
  },
  bubble(c, x, y, s, t, n) {
    for (let i = 0; i < 5; i++) {
      const p = (rand(n + i) + t * 0.12) % 1, bx = x + s * rand(n * 3 + i), by = y + s * (1.1 - p * 1.2), r = s * (0.05 + rand(i + n) * 0.08);
      dot(c, bx, by, r, 'rgba(255,255,255,.28)');
      dot(c, bx - r * 0.35, by - r * 0.35, r * 0.3, 'rgba(255,255,255,.9)');
    }
  },
  metal(c, x, y, s, t) {
    fade(c, x, y, s, [[0, 'rgba(255,255,255,.55)'], [0.35, 'rgba(0,0,0,.12)'], [0.6, 'rgba(255,255,255,.35)'], [1, 'rgba(0,0,0,.3)']]);
    const sx = x + ((t * 0.45) % 2.4 - 0.7) * s;
    line(c, [sx, y + s, sx + s * 0.55, y], 'rgba(255,255,255,.45)', s * 0.13);
    for (const [dx, dy] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]] as const) dot(c, x + s * dx, y + s * dy, s * 0.045, 'rgba(40,40,60,.55)');
  },
  sakura(c, x, y, s, t, n) {
    for (let i = 0; i < 3; i++) {
      const cx = x + s * (0.2 + rand(n + i) * 0.6), cy = y + s * (0.2 + rand(n * 2 + i) * 0.6), r = s * 0.075, a = t * 0.4 + i;
      for (let p = 0; p < 5; p++) dot(c, cx + Math.cos(a + p * TAU / 5) * r, cy + Math.sin(a + p * TAU / 5) * r, r * 0.75, 'rgba(255,214,236,.85)');
      dot(c, cx, cy, r * 0.5, '#ffd24a');
    }
  },
  slime(c, x, y, s, t, n) {
    wave(c, x, y, s, 0.62, 0.05, t * 2 + n, 'rgba(190,255,90,.45)');
    for (let i = 0; i < 3; i++) {
      const dx = x + s * (0.18 + i * 0.3), len = s * (0.2 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 2 + n)));
      line(c, [dx, y, dx, y + len], 'rgba(190,255,90,.75)', s * 0.11);
      dot(c, dx, y + len, s * 0.08, 'rgba(190,255,90,.75)');
    }
  },
  water(c, x, y, s, t, n) {
    wave(c, x, y, s, 0.42, 0.07, t * 2.4 + n, 'rgba(120,220,255,.5)');
    wave(c, x, y, s, 0.62, 0.06, -t * 3 + n, 'rgba(20,120,235,.45)');
    for (let i = 0; i < 3; i++) dot(c, x + s * rand(n + i), y + s * (1 - (rand(i) + t * 0.3) % 0.6), s * 0.035, 'rgba(255,255,255,.85)');
  },
  neon(c, x, y, s, t, n, face) {
    c.fillStyle = 'rgba(8,4,30,.72)'; c.fillRect(x, y, s, s);
    const glow = 0.65 + Math.sin(t * 3 + n) * 0.35;
    c.save(); c.strokeStyle = face;
    c.beginPath(); c.roundRect(x + s * 0.17, y + s * 0.17, s * 0.66, s * 0.66, s * 0.14);
    c.globalAlpha = 0.35 * glow; c.lineWidth = s * 0.19; c.stroke();
    c.globalAlpha = 1; c.lineWidth = s * 0.075; c.stroke(); c.restore();
  },
  crystal(c, x, y, s, t, n) {
    const m = x + s * 0.5, k = y + s * 0.5;
    const tri = (a: number, b: number, d: number, e: number, color: string) => {
      c.fillStyle = color; c.beginPath(); c.moveTo(m, k); c.lineTo(a, b); c.lineTo(d, e); c.fill();
    };
    tri(x, y, x + s, y, 'rgba(255,255,255,.5)'); tri(x, y, x, y + s, 'rgba(255,255,255,.22)');
    tri(x + s, y, x + s, y + s, 'rgba(0,0,0,.14)'); tri(x, y + s, x + s, y + s, 'rgba(0,0,0,.28)');
    const g = Math.max(0, Math.sin(t * 2 + n * 4));
    line(c, [x + s * 0.25, y + s * (0.25 - g * 0.12), x + s * 0.25, y + s * (0.25 + g * 0.12)], '#fff', s * 0.035);
    line(c, [x + s * (0.25 - g * 0.12), y + s * 0.25, x + s * (0.25 + g * 0.12), y + s * 0.25], '#fff', s * 0.035);
  },
  electric(c, x, y, s, t, n) {
    c.fillStyle = 'rgba(10,10,50,.3)'; c.fillRect(x, y, s, s);
    const frame = Math.floor(t * 9);
    for (let b = 0; b < 2; b++) {
      const pts: number[] = [];
      for (let i = 0; i <= 5; i++) pts.push(x + s * i / 5, y + s * (0.25 + b * 0.5) + (rand(frame + i + b * 9 + n) - 0.5) * s * 0.35);
      line(c, pts, 'rgba(120,230,255,.6)', s * 0.09); line(c, pts, '#fff', s * 0.03);
    }
  },
  fire(c, x, y, s, t, n) {
    fade(c, x, y, s, [[0, 'rgba(0,0,0,.1)'], [1, 'rgba(255,90,0,.7)']]);
    const layers: [string, number][] = [['rgba(255,80,0,.85)', 1], ['rgba(255,170,0,.9)', 0.68], ['rgba(255,245,150,.95)', 0.38]];
    for (const [color, k] of layers) for (let i = 0; i < 3; i++) {
      const h = s * (0.5 + 0.22 * Math.sin(t * 9 + i * 2.1 + n * 5)) * k;
      flame(c, x + s * (0.2 + i * 0.3) + Math.sin(t * 6 + i) * s * 0.03, y + s * 1.02, s * 0.2 * (0.5 + k / 2), h, color);
    }
  },
  lava(c, x, y, s, t, n) {
    c.fillStyle = 'rgba(30,8,4,.62)'; c.fillRect(x, y, s, s);
    const glow = `rgba(255,${120 + Math.floor(80 * (0.5 + 0.5 * Math.sin(t * 2.5 + n)))},20,.95)`;
    for (let i = 0; i < 3; i++) {
      const a = y + s * (0.18 + i * 0.3);
      line(c, [x, a + rand(n + i) * s * 0.2, x + s * 0.3, a, x + s * 0.55, a + s * 0.2, x + s, a + rand(n + i + 4) * s * 0.2], glow, s * 0.055);
    }
    dot(c, x + s * rand(n), y + s * (1 - (t * 0.35 + rand(n + 2)) % 1), s * 0.05, '#ffdd66');
  },
  galaxy(c, x, y, s, t, n) {
    fade(c, x, y, s, [[0, 'rgba(18,8,60,.8)'], [0.6, 'rgba(110,30,150,.45)'], [1, 'rgba(10,20,70,.8)']]);
    for (let i = 0; i < 9; i++) dot(c, x + s * rand(n + i), y + s * rand(n * 7 + i), s * (0.012 + 0.025 * Math.abs(Math.sin(t * 2 + i + n))), '#fff');
  },
  gold(c, x, y, s, t, n) {
    fade(c, x, y, s, [[0, 'rgba(255,236,140,.75)'], [0.5, 'rgba(190,130,0,.35)'], [1, 'rgba(255,205,60,.65)']]);
    c.strokeStyle = '#ffe27a'; c.lineWidth = s * 0.08; c.strokeRect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8);
    const sx = x + ((t * 0.55 + n * 0.1) % 2.2 - 0.6) * s;
    line(c, [sx, y + s, sx + s * 0.5, y], 'rgba(255,255,255,.65)', s * 0.11);
  },
  rainbow(c, x, y, s, t, n) {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = `hsla(${(t * 90 + i * 55 + n * 30) % 360},95%,62%,.6)`;
      c.fillRect(x, y + s * i / 6, s, s / 6 + 1);
    }
    fade(c, x, y, s, [[0, 'rgba(255,255,255,.35)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.15)']]);
  },
};
