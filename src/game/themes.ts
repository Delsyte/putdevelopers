/** Twenty illustrated level themes, drawn on a 390×800 stage. `still` is painted once, `live` every frame. */
type C = CanvasRenderingContext2D;
export interface Theme { name: [string, string]; board: [string, string]; still(c: C): void; live(c: C, t: number): void; }

const TAU = Math.PI * 2;
const rnd = (n: number) => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v); };
const sky = (c: C, stops: string[]) => {
  const g = c.createLinearGradient(0, 0, 0, 800);
  stops.forEach((k, i) => g.addColorStop(i / (stops.length - 1), k));
  c.fillStyle = g; c.fillRect(-200, -200, 790, 1200);
};
const poly = (c: C, color: string, p: number[]) => {
  c.fillStyle = color; c.beginPath(); c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.fill();
};
const circ = (c: C, x: number, y: number, r: number, color: string | CanvasGradient) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill(); };
const oval = (c: C, x: number, y: number, rx: number, ry: number, color: string) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
const box = (c: C, x: number, y: number, w: number, h: number, color: string, r = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c: C, color: string, w: number, p: number[]) => {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
};
const glow = (c: C, x: number, y: number, r: number, color: string) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); circ(c, x, y, r, g);
};
const hill = (c: C, y: number, amp: number, color: string, phase: number) => {
  const p = [-200, 900];
  for (let x = -200; x <= 590; x += 10) p.push(x, y + Math.sin(x / 60 + phase) * amp + Math.sin(x / 23 + phase) * amp * 0.3);
  p.push(590, 900); poly(c, color, p);
};
const pine = (c: C, x: number, y: number, h: number, color: string) => {
  box(c, x - h * 0.04, y - h * 0.15, h * 0.08, h * 0.18, '#3d2617');
  for (let i = 0; i < 3; i++) poly(c, color, [x - h * (0.32 - i * 0.07), y - h * (0.12 + i * 0.24), x, y - h * (0.55 + i * 0.23), x + h * (0.32 - i * 0.07), y - h * (0.12 + i * 0.24)]);
};
const palm = (c: C, x: number, y: number, h: number, d: number, color: string, sway = 0) => {
  const tx = x + d * 26 + sway, ty = y - h;
  c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + d * 14, y - h * 0.5, tx, ty); c.stroke();
  c.lineWidth = 5;
  for (let a = 0; a < 7; a++) {
    const n = a * 0.9;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(n) * 28, ty - Math.abs(Math.sin(n)) * 28, tx + Math.cos(n) * 54 + sway, ty + 8 + Math.sin(n) * 12); c.stroke();
  }
};

// ----- moving parts -----
const twinkle = (c: C, t: number, n: number, height: number, color = '#fff') => {
  for (let i = 0; i < n; i++) {
    c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 1.7));
    circ(c, rnd(i) * 390, rnd(i + 50) * height, 0.6 + rnd(i + 9) * 1.4, color);
  }
  c.globalAlpha = 1;
};
/** Particles drifting down (speed > 0) or up (speed < 0). */
const drift = (c: C, t: number, n: number, speed: number, draw: (x: number, y: number, i: number) => void) => {
  for (let i = 0; i < n; i++) {
    const k = (((rnd(i + 3) + t * speed * (0.6 + rnd(i) * 0.8)) % 1) + 1) % 1;
    draw(rnd(i + 11) * 390 + Math.sin(t + i) * 14, k * 830 - 15, i);
  }
};
const bird = (c: C, x: number, y: number, s: number, t: number, color: string) =>
  line(c, color, 2.2, [x - s, y - Math.sin(t * 8) * s * 0.5, x, y, x + s, y - Math.sin(t * 8) * s * 0.5]);
const flock = (c: C, t: number, y: number, color: string) => {
  for (let i = 0; i < 3; i++) bird(c, ((t * 28 + i * 26) % 520) - 60, y + i * 9 + Math.sin(t + i) * 6, 8, t + i, color);
};
const cloud = (c: C, x: number, y: number, s: number, color: string) => {
  for (const [dx, dy, r] of [[0, 0, 1], [1, -0.35, 1.25], [2.1, 0, 0.95], [1, 0.25, 1.1]] as const) circ(c, x + dx * s, y + dy * s, r * s, color);
};
const clouds = (c: C, t: number, color: string) => { for (let i = 0; i < 3; i++) cloud(c, ((t * (7 + i * 3) + i * 190) % 560) - 110, 115 + i * 52, 17 - i * 2, color); };
const fish = (c: C, x: number, y: number, s: number, color: string, d: number) => {
  oval(c, x, y, s, s * 0.55, color);
  poly(c, color, [x - d * s * 0.8, y, x - d * s * 1.6, y - s * 0.6, x - d * s * 1.6, y + s * 0.6]);
  circ(c, x + d * s * 0.5, y - s * 0.1, s * 0.14, '#fff'); circ(c, x + d * s * 0.54, y - s * 0.1, s * 0.07, '#05243d');
};
const flame = (c: C, x: number, y: number, w: number, h: number, t: number) => {
  for (const [color, k] of [['#ff5a00', 1], ['#ffa000', 0.66], ['#ffe066', 0.36]] as const) {
    const hh = h * k * (0.85 + 0.15 * Math.sin(t * 11 + x + k * 5));
    c.fillStyle = color; c.beginPath(); c.moveTo(x - w * k, y); c.quadraticCurveTo(x - w * k * 0.6, y - hh * 0.5, x, y - hh);
    c.quadraticCurveTo(x + w * k * 0.6, y - hh * 0.5, x + w * k, y); c.fill();
  }
};

// ----- the themes -----
const theme = (id: string, en: string, board: [string, string], still: (c: C) => void, live: (c: C, t: number) => void): Theme => ({ name: [id, en], board, still, live });

export const THEMES: Theme[] = [
  theme('Hutan', 'Forest', ['#2f6b45', '#123524'], c => {
    sky(c, ['#0f3b33', '#2f7d55', '#b9e08a']); glow(c, 300, 150, 140, 'rgba(255,250,190,.55)');
    hill(c, 590, 22, '#2e7a4d', 1); for (let i = 0; i < 11; i++) pine(c, i * 40 - 5, 640 + rnd(i) * 22, 90 + rnd(i + 2) * 50, '#1f6b43');
    hill(c, 680, 10, '#1a5436', 3); for (const [x, h] of [[18, 210], [62, 130], [332, 150], [378, 230]] as const) pine(c, x, 735, h, '#0f3d29');
    hill(c, 728, 8, '#0c2e20', 5);
  }, (c, t) => {
    drift(c, t, 14, 0.05, (x, y, i) => { c.save(); c.translate(x, y); c.rotate(t * 1.5 + i); oval(c, 0, 0, 6, 3, i % 2 ? '#c8ec6a' : '#f2c14e'); c.restore(); });
    flock(c, t, 165, '#123524');
  }),
  theme('Pantai', 'Beach', ['#2e7f9e', '#0f3f57'], c => {
    sky(c, ['#3aa8f0', '#9fe3ff', '#fff0c2']); glow(c, 80, 150, 130, 'rgba(255,240,150,.8)'); circ(c, 80, 150, 36, '#ffe066');
    box(c, -200, 600, 790, 300, '#1fa6c9'); box(c, -200, 640, 790, 260, '#1890b8');
    hill(c, 690, 7, '#f5d38a', 2); hill(c, 735, 9, '#e8bd6c', 4);
    poly(c, '#ff5d73', [268, 668, 318, 636, 368, 668]); poly(c, '#fff', [296, 668, 318, 636, 340, 668]); line(c, '#8a5a2b', 4, [318, 668, 318, 716]);
  }, (c, t) => {
    clouds(c, t, 'rgba(255,255,255,.8)');
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) line(c, 'rgba(255,255,255,.65)', 2.5, [i * 75 + Math.sin(t + r) * 18 - 10, 615 + r * 26, i * 75 + Math.sin(t + r) * 18 + 16, 615 + r * 26]);
    palm(c, 30, 735, 180, 1, '#1f6b43', Math.sin(t * 1.3) * 5); flock(c, t, 230, '#24546e');
  }),
  theme('Air Terjun', 'Waterfall', ['#3c6e71', '#153a40'], c => {
    sky(c, ['#123a52', '#4aa3a8', '#c8f2e2']);
    poly(c, '#35605a', [-200, 900, -200, 430, 40, 470, 110, 560, 135, 900]); poly(c, '#2c524d', [255, 900, 280, 560, 345, 440, 590, 420, 590, 900]);
    box(c, 135, 540, 120, 210, '#8fe0f0'); hill(c, 735, 6, '#2b9bb8', 1);
    for (let i = 0; i < 6; i++) { circ(c, 20 + i * 13, 472 + i * 16, 22, '#2f8a55'); circ(c, 372 - i * 13, 445 + i * 19, 24, '#2f8a55'); }
  }, (c, t) => {
    for (let i = 0; i < 22; i++) { const y = 540 + ((t * 190 + rnd(i) * 200) % 200); line(c, 'rgba(255,255,255,.8)', 2 + rnd(i + 4) * 2, [140 + rnd(i + 1) * 110, y, 140 + rnd(i + 1) * 110, y + 18]); }
    for (let i = 0; i < 10; i++) circ(c, 135 + i * 13.5, 742 + Math.sin(t * 5 + i) * 4, 12 + Math.sin(t * 3 + i * 2) * 3, 'rgba(255,255,255,.75)');
    flock(c, t, 170, '#0f3040');
  }),
  theme('Sawah', 'Rice Fields', ['#6b7f2a', '#2f3d10'], c => {
    sky(c, ['#f7884f', '#ffc56e', '#ffeeb0']); circ(c, 195, 560, 62, '#fff3b0');
    poly(c, '#8a6f9e', [-60, 610, 100, 440, 250, 610]); poly(c, '#77608c', [160, 610, 300, 470, 450, 610]);
    ['#c3d34f', '#a3c23f', '#86ad35', '#6a962c', '#537d25'].forEach((k, i) => hill(c, 600 + i * 32, 7, k, i * 2));
    for (let i = 0; i < 46; i++) line(c, '#3f6b1d', 2, [rnd(i) * 390, 690 + rnd(i + 7) * 90, rnd(i) * 390 + 4, 676 + rnd(i + 7) * 90]);
    box(c, 296, 640, 50, 34, '#8a4b2a'); poly(c, '#5c2e18', [286, 642, 321, 614, 356, 642]); box(c, 314, 652, 14, 22, '#ffd27a');
  }, (c, t) => { flock(c, t, 150, '#6b3a2a'); flock(c, t + 9, 240, '#6b3a2a'); drift(c, t, 12, -0.02, (x, y) => circ(c, x, y, 1.8, 'rgba(255,250,200,.8)')); }),
  theme('Candi', 'Temple', ['#5a2a56', '#2a0f30'], c => {
    sky(c, ['#2b1055', '#b0436a', '#ff9a56', '#ffd27a']); glow(c, 195, 420, 210, 'rgba(255,230,150,.75)'); circ(c, 195, 420, 66, '#ffe9a8');
    poly(c, '#733062', [-40, 640, 80, 450, 220, 640]); poly(c, '#5c2757', [160, 640, 310, 440, 440, 640]); hill(c, 690, 6, '#4a1f4a', 1);
    const stupa = (x: number, y: number, s: number) => { box(c, x - s / 2, y - s * 0.2, s, s * 0.2, '#2a0f30'); c.beginPath(); c.fillStyle = '#2a0f30'; c.arc(x, y - s * 0.2, s * 0.38, Math.PI, 0); c.fill(); poly(c, '#2a0f30', [x - s * 0.08, y - s * 0.5, x, y - s, x + s * 0.08, y - s * 0.5]); };
    [190, 154, 118, 84].forEach((w, i) => { const y = 722 - i * 20; box(c, 195 - w / 2, y - 20, w, 20, '#2a0f30'); for (let x = 195 - w / 2 + 8; x < 195 + w / 2 - 8; x += 16) box(c, x, y - 15, 7, 13, '#ffb45c', 3); stupa(195 - w / 2 + 6, y - 20, 16); stupa(195 + w / 2 - 6, y - 20, 16); });
    stupa(195, 642, 54); hill(c, 728, 6, '#2a1230', 3); hill(c, 762, 9, '#1c0b24', 5);
  }, (c, t) => { twinkle(c, t, 30, 200); palm(c, 34, 735, 170, 1, '#2a1230', Math.sin(t) * 5); palm(c, 358, 735, 145, -1, '#2a1230', Math.sin(t + 2) * 5); flock(c, t, 215, '#2a1230'); }),
  theme('Laut Dalam', 'Deep Sea', ['#114272', '#061e42'], c => {
    sky(c, ['#43c6e8', '#1475b8', '#0a3470', '#051636']);
    for (const [x, w] of [[40, 30], [140, 55], [260, 25], [320, 45]] as const) poly(c, 'rgba(200,250,255,.09)', [x, 0, x + w, 0, x + w + 130, 800, x + 40, 800]);
    hill(c, 690, 16, '#123a63', 2);
    const coral = (x: number, y: number, len: number, a: number, color: string, w: number): void => { if (len < 8) return; const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len; line(c, color, w, [x, y, nx, ny]); coral(nx, ny, len * 0.72, a - 0.5, color, w * 0.75); coral(nx, ny, len * 0.72, a + 0.5, color, w * 0.75); };
    coral(110, 745, 34, -1.57, '#ff5f7e', 10); coral(268, 740, 30, -1.57, '#ff9a3c', 9); coral(200, 765, 20, -1.57, '#b56bff', 7); hill(c, 750, 9, '#d9a35f', 4); hill(c, 778, 8, '#b98348', 1);
  }, (c, t) => {
    for (const [x, h, k] of [[28, 170, '#1f9e76'], [58, 115, '#2bc48f'], [355, 190, '#1f9e76'], [326, 105, '#2bc48f']] as const) {
      c.strokeStyle = k; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 765);
      for (let i = 1; i <= 5; i++) c.quadraticCurveTo(x + (i % 2 ? 16 : -16) + Math.sin(t * 2 + i) * 6, 765 - h * (i - 0.5) / 5, x + Math.sin(t * 2 + i) * 4, 765 - h * i / 5);
      c.stroke();
    }
    ([[170, 24, 26, '#ffb22e', 1], [205, 13, 34, '#ffd166', 1], [132, 17, -30, '#ff6b8b', -1], [655, 22, -22, '#8ef0c0', -1]] as const).forEach(([y, s, v, k, d], i) => fish(c, (((i * 130 + t * v) % 480) + 480) % 480 - 45, y + Math.sin(t * 2 + i) * 6, s, k, d));
    drift(c, t, 26, -0.07, (x, y, i) => { c.strokeStyle = 'rgba(220,250,255,.65)'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 2 + rnd(i) * 5, 0, TAU); c.stroke(); });
  }),
  theme('Gua Es', 'Ice Cave', ['#3a6ea5', '#163a63'], c => {
    sky(c, ['#0d2b52', '#2f78b7', '#bfeaff']);
    for (let i = 0; i < 13; i++) { const x = i * 33 - 12, h = 80 + rnd(i) * 130; poly(c, i % 2 ? '#bfe6ff' : '#8fccf5', [x, -200, x + 40, -200, x + 40, 40, x + 20, 40 + h, x, 40]); }
    hill(c, 690, 18, '#9fd3f5', 1);
    for (const [x, h] of [[24, 150], [58, 90], [330, 110], [368, 175], [196, 70]] as const) { poly(c, '#d8f3ff', [x - 22, 735, x, 735 - h, x + 22, 735]); poly(c, '#86c5ee', [x, 735 - h, x + 22, 735, x + 4, 735]); }
    hill(c, 735, 9, '#e9f9ff', 4);
  }, (c, t) => { drift(c, t, 34, 0.045, (x, y, i) => circ(c, x, y, 1 + rnd(i) * 2.4, '#fff')); twinkle(c, t * 2, 16, 750, '#e8fbff'); }),
  theme('Gurun', 'Desert', ['#9a5a2e', '#5a2e14'], c => {
    sky(c, ['#e8604c', '#ff9f4a', '#ffd97a']); circ(c, 290, 180, 52, '#fff0a8');
    hill(c, 610, 34, '#e79a4d', 1); hill(c, 665, 28, '#d8823a', 3); hill(c, 725, 18, '#bd6a2c', 5);
    const cactus = (x: number, y: number, s: number) => { box(c, x, y - s, s * 0.22, s, '#2f7a4a', s * 0.11); line(c, '#2f7a4a', s * 0.15, [x, y - s * 0.45, x - s * 0.24, y - s * 0.45, x - s * 0.24, y - s * 0.75]); line(c, '#2f7a4a', s * 0.15, [x + s * 0.2, y - s * 0.3, x + s * 0.46, y - s * 0.3, x + s * 0.46, y - s * 0.62]); };
    cactus(36, 735, 130); cactus(330, 718, 90); cactus(270, 650, 40);
  }, (c, t) => { flock(c, t * 0.6, 135, '#7a2f22'); for (let i = 0; i < 40; i++) circ(c, (rnd(i) * 390 + t * (60 + rnd(i + 2) * 80)) % 400 - 5, 600 + rnd(i + 5) * 190 + Math.sin(t * 3 + i) * 5, 1.4, 'rgba(255,230,170,.7)'); }),
  theme('Piramida', 'Pyramids', ['#4c3b7a', '#1f1645'], c => {
    sky(c, ['#14103a', '#4b2a78', '#e07a5f', '#f6c177']); circ(c, 72, 160, 34, '#fdf1c7'); circ(c, 86, 150, 29, '#1d1548');
    const pyr = (x: number, y: number, w: number) => { poly(c, '#e8b45a', [x - w / 2, y, x, y - w * 0.62, x + w * 0.12, y]); poly(c, '#b47a35', [x, y - w * 0.62, x + w / 2, y, x + w * 0.12, y]); };
    pyr(96, 690, 190); pyr(268, 705, 250); pyr(360, 672, 100); hill(c, 704, 8, '#c98f45', 2); hill(c, 748, 10, '#9a662c', 4);
  }, (c, t) => { twinkle(c, t, 45, 330); palm(c, 26, 750, 125, 1, '#3a2410', Math.sin(t * 1.2) * 4); }),
  theme('Kuil Jepang', 'Japanese Shrine', ['#7a3a5a', '#3a1430'], c => {
    sky(c, ['#4a3a8a', '#d77ca8', '#ffd1c1']); poly(c, '#7b6aa8', [-10, 680, 195, 430, 400, 680]); poly(c, '#fff', [150, 485, 195, 430, 240, 485, 220, 475, 205, 492, 185, 472, 170, 490]);
    hill(c, 690, 8, '#5a2f55', 1);
    box(c, 133, 640, 13, 100, '#d8343c'); box(c, 244, 640, 13, 100, '#d8343c'); box(c, 112, 628, 166, 14, '#d8343c', 4); box(c, 126, 662, 138, 9, '#d8343c'); box(c, 104, 618, 182, 11, '#2a1028', 5);
    hill(c, 740, 8, '#3a1a3c', 3);
    for (const [x, y] of [[20, 560], [372, 540]] as const) { line(c, '#4a2533', 12, [x, 760, x, y]); for (let i = 0; i < 11; i++) circ(c, x + (rnd(i + x) - 0.5) * 100, y + (rnd(i + y) - 0.5) * 70, 24, i % 2 ? '#ff9fc4' : '#ffc3da'); }
  }, (c, t) => { drift(c, t, 26, 0.055, (x, y, i) => { c.save(); c.translate(x, y); c.rotate(t * 2 + i); oval(c, 0, 0, 5, 3, '#ffd3e6'); c.restore(); }); }),
  theme('Negeri Permen', 'Candy Land', ['#a2488e', '#5c1f55'], c => {
    sky(c, ['#8ec5ff', '#ffc3e6', '#fff1c9']); hill(c, 610, 30, '#ffa8d2', 1); hill(c, 665, 24, '#b6f0c8', 3);
    for (const [x, y, r, k] of [[42, 640, 34, '#ff5d8f'], [106, 690, 24, '#8f6bff'], [318, 660, 30, '#ffb03a'], [366, 605, 22, '#35b6ff']] as const) {
      line(c, '#fff', 7, [x, y, x, y + 110]); circ(c, x, y, r, k);
      c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); for (let a = 0; a < 14; a += 0.3) c.lineTo(x + Math.cos(a) * a * r / 15, y + Math.sin(a) * a * r / 15); c.stroke();
    }
    box(c, 156, 672, 80, 56, '#c9854a', 6); poly(c, '#fff', [146, 674, 196, 632, 246, 674]); box(c, 186, 698, 20, 30, '#6b3a1e', 8); for (let i = 0; i < 6; i++) circ(c, 160 + i * 14.5, 672, 8, '#fff');
    circ(c, 196, 628, 9, '#e8304f'); hill(c, 728, 9, '#ff85bd', 5);
  }, (c, t) => { clouds(c, t, 'rgba(255,255,255,.85)'); drift(c, t, 26, 0.04, (x, y, i) => { c.save(); c.translate(x, y); c.rotate(t * 2 + i); box(c, -4, -1.5, 8, 3, ['#ff5d8f', '#35b6ff', '#ffd23a', '#7ee08a'][i % 4]!, 1.5); c.restore(); }); }),
  theme('Kastil', 'Castle', ['#40407a', '#1a1a42'], c => {
    sky(c, ['#1b1f5c', '#5a63b8', '#f2a6a0']); circ(c, 310, 150, 30, '#fff4d0'); hill(c, 660, 26, '#4d4a86', 1);
    const tower = (x: number, y: number, w: number, h: number) => { box(c, x, y - h, w, h, '#8d88b8'); poly(c, '#c2456b', [x - 6, y - h, x + w / 2, y - h - w * 1.3, x + w + 6, y - h]); box(c, x + w / 2 - 4, y - h + 16, 8, 14, '#ffd66b', 4); };
    tower(118, 710, 30, 105); tower(242, 710, 30, 105); tower(180, 670, 32, 90); box(c, 140, 645, 110, 75, '#a19cc8'); for (let i = 0; i < 7; i++) box(c, 140 + i * 16.5, 636, 10, 11, '#a19cc8'); box(c, 180, 678, 30, 42, '#3a2a50', 15);
    hill(c, 718, 10, '#2f5a4a', 3); for (let i = 0; i < 6; i++) pine(c, i < 3 ? 14 + i * 34 : 290 + (i - 3) * 40, 750, 70 + rnd(i) * 30, '#1d4438'); hill(c, 758, 7, '#163528', 5);
  }, (c, t) => {
    twinkle(c, t, 22, 260);
    for (const [x, y] of [[133, 566], [257, 566], [196, 538]] as const) { line(c, '#ddd', 2, [x, y + 6, x, y - 14]); poly(c, '#ffd23a', [x, y - 14, x + 20, y - 10 + Math.sin(t * 6 + x) * 3, x, y - 4]); }
    clouds(c, t, 'rgba(210,200,255,.35)');
  }),
  theme('Kapal Bajak Laut', 'Pirate Ship', ['#24506e', '#0c2438'], c => {
    sky(c, ['#0b1736', '#23406e', '#c46a6a', '#f2b46b']); circ(c, 76, 165, 40, '#ffe9b5'); box(c, -200, 660, 790, 240, '#133b5c');
  }, (c, t) => {
    twinkle(c, t, 30, 230);
    const b = Math.sin(t * 1.6) * 5;
    c.save(); c.translate(225, 690 + b); c.rotate(Math.sin(t * 1.1) * 0.025);
    poly(c, '#4a2a18', [-100, -28, 104, -28, 78, 24, -70, 24]); box(c, -96, -36, 192, 9, '#6b3f22');
    for (const [x, h] of [[-48, 118], [30, 145]] as const) { line(c, '#3a2012', 6, [x, -34, x, -34 - h]); poly(c, '#eadfc4', [x - 34, -34 - h + 22, x + 36, -34 - h + 22, x + 30, -58, x - 28, -58]); poly(c, '#1b1b25', [x, -34 - h, x + 30, -34 - h + 9, x, -34 - h + 18]); }
    circ(c, 30, -122, 9, '#1b1b25'); for (let i = 0; i < 4; i++) circ(c, -55 + i * 36, -6, 6, '#ffd66b');
    c.restore();
    for (let r = 0; r < 3; r++) hill(c, 708 + r * 24, 6, ['#1b527d', '#16446a', '#103454'][r]!, t * (1.6 - r * 0.4) + r * 2);
  }),
  theme('Hutan Peri', 'Fairy Forest', ['#4a3a8a', '#201650'], c => {
    sky(c, ['#0e0b2e', '#32206b', '#6d3fa8', '#3fbfa8']); hill(c, 680, 20, '#2b2a6e', 1);
    const shroom = (x: number, y: number, s: number, k: string) => { box(c, x - s * 0.14, y - s * 0.6, s * 0.28, s * 0.7, '#f1e6ff', s * 0.14); glow(c, x, y - s * 0.65, s, k + '66'); c.fillStyle = k; c.beginPath(); c.ellipse(x, y - s * 0.55, s * 0.55, s * 0.42, 0, Math.PI, 0); c.fill(); for (let i = 0; i < 3; i++) circ(c, x - s * 0.25 + i * s * 0.25, y - s * 0.72 - (i % 2) * s * 0.1, s * 0.06, '#fff'); };
    shroom(44, 735, 105, '#ff5fb0'); shroom(108, 738, 54, '#46e0ff'); shroom(338, 732, 88, '#b06bff'); shroom(284, 742, 46, '#ffd23a'); shroom(196, 728, 36, '#5cf0a0');
    hill(c, 738, 8, '#1a1a4a', 3);
    for (const x of [-6, 396]) line(c, '#171040', 36, [x, 800, x + (x < 0 ? 14 : -14), 180]);
  }, (c, t) => {
    for (let i = 0; i < 24; i++) { const x = rnd(i) * 390 + Math.sin(t * 0.7 + i) * 26, y = 130 + rnd(i + 4) * 600 + Math.cos(t * 0.9 + i * 2) * 20; glow(c, x, y, 9, 'rgba(220,255,140,.7)'); circ(c, x, y, 1.8, '#f6ffb0'); }
  }),
  theme('Sarang Naga', "Dragon's Lair", ['#6e2a2a', '#2e0c10'], c => {
    sky(c, ['#14060c', '#4a1220', '#a3301f', '#ff8a2a']);
    for (let i = 0; i < 10; i++) { const x = i * 44 - 12; poly(c, '#1c0a10', [x, -200, x + 52, -200, x + 52, 20, x + 26, 60 + rnd(i) * 100, x, 20]); }
    hill(c, 700, 22, '#2a0d12', 1);
    for (let i = 0; i < 90; i++) oval(c, 110 + rnd(i) * 180, 738 - rnd(i + 3) * 34 * (1 - Math.abs(rnd(i) - 0.5) * 1.6), 8, 5, i % 3 ? '#ffc93c' : '#d99a1a');
    poly(c, '#111', [22, 738, 34, 690, 20, 660, 48, 672, 58, 626, 70, 668, 108, 634, 90, 682, 118, 700, 84, 704, 96, 738]); poly(c, '#111', [58, 626, 46, 602, 74, 612, 94, 604, 86, 622, 70, 632]); circ(c, 72, 618, 2.6, '#ffe066');
    hill(c, 742, 8, '#18070b', 4);
  }, (c, t) => { flame(c, 344, 730, 17, 66, t); box(c, 336, 728, 16, 24, '#4a3328'); drift(c, t, 30, -0.08, (x, y, i) => circ(c, x, y, 1 + rnd(i) * 2, i % 2 ? '#ffb13a' : '#ff6a2a')); }),
  theme('Gunung Api', 'Volcano', ['#5c2324', '#22090c'], c => {
    sky(c, ['#1a0710', '#5a141c', '#d0481f', '#ff9c3a']);
    poly(c, '#2b1216', [-30, 740, 140, 520, 250, 520, 420, 740]); poly(c, '#ff7a1a', [140, 520, 250, 520, 232, 545, 218, 532, 205, 600, 192, 536, 170, 556]);
    line(c, '#ff8a1f', 9, [198, 560, 180, 620, 198, 660, 168, 735]); line(c, '#ff5a14', 6, [225, 540, 250, 610, 240, 680, 268, 738]);
    hill(c, 726, 9, '#1c0a0d', 2); hill(c, 762, 7, '#ff6a14', 4); hill(c, 778, 7, '#c8370e', 1);
  }, (c, t) => {
    glow(c, 195, 515, 90 + Math.sin(t * 3) * 14, 'rgba(255,150,40,.75)');
    for (let i = 0; i < 6; i++) { const k = (t * 0.11 + i / 6) % 1; circ(c, 195 + Math.sin(i * 3 + t) * 20 + k * 50, 505 - k * 340, 14 + k * 34, `rgba(70,45,55,${0.5 * (1 - k)})`); }
    for (let i = 0; i < 18; i++) { const k = (t * 0.55 + rnd(i)) % 1; circ(c, 195 + (rnd(i + 2) - 0.5) * 220 * k, 520 - Math.sin(k * Math.PI) * (60 + rnd(i + 6) * 120) + k * 60, 2.6, i % 2 ? '#ffd23a' : '#ff6a14'); }
  }),
  theme('Kota Neon', 'Neon City', ['#2e1668', '#16083a'], c => {
    sky(c, ['#0a0324', '#2a0a5e', '#7a1a86', '#ff3d8b']); glow(c, 295, 135, 110, 'rgba(120,230,255,.6)'); circ(c, 295, 135, 42, '#dffaff'); circ(c, 311, 123, 36, '#1c0850');
    const row = (base: number, color: string, min: number, max: number, seed: number) => {
      for (let i = 0, x = -8; x < 390; i++) {
        const w = 34 + rnd(seed + i) * 36, h = min + rnd(seed + i + 40) * (max - min);
        box(c, x, base - h, w, h + 200, color); box(c, x, base - h, w, 2.5, i % 2 ? '#4df3ff' : '#ff5fd2');
        for (let y = base - h + 10; y < base - 8; y += 15) for (let wx = x + 6; wx < x + w - 9; wx += 12) if (rnd(wx * 3 + y) < 0.32) box(c, wx, y, 6, 8, ['#ffe66d', '#4df3ff', '#ff5fd2'][Math.floor(rnd(wx + y) * 3)]!);
        x += w + 3;
      }
    };
    row(640, '#3b1a72', 90, 240, 2); row(712, '#1d0b47', 60, 170, 90); box(c, -200, 712, 790, 200, '#0b0322');
  }, (c, t) => {
    twinkle(c, t, 40, 300);
    for (let i = -4; i <= 4; i++) line(c, '#4df3ff', 2, [195 + i * 20, 712, 195 + i * 110, 800]);
    for (let i = 0; i < 4; i++) { const k = (t * 0.35 + i / 4) % 1; line(c, '#ff5fd2', 2.5, [0, 712 + k * k * 88, 390, 712 + k * k * 88]); }
    const k = (t * 0.22) % 1; if (k < 0.3) line(c, 'rgba(255,255,255,.85)', 2, [360 - k * 900, 80 + k * 300, 390 - k * 900, 70 + k * 300]);
  }),
  theme('Aurora', 'Aurora', ['#1d4a66', '#0a2036'], c => {
    sky(c, ['#04112b', '#0b2a4a', '#1f5a6e']); poly(c, '#35507a', [-40, 690, 90, 520, 210, 690]); poly(c, '#2c426a', [150, 690, 290, 500, 440, 690]);
    poly(c, '#eaf6ff', [62, 556, 90, 520, 118, 558, 98, 550, 86, 564, 76, 550]); poly(c, '#eaf6ff', [258, 543, 290, 500, 324, 545, 302, 536, 290, 552, 276, 538]);
    hill(c, 690, 12, '#cfe6f7', 1); for (let i = 0; i < 9; i++) pine(c, i * 48, 722 + rnd(i) * 14, 60 + rnd(i + 4) * 45, '#16394a'); hill(c, 735, 9, '#eef8ff', 4);
    box(c, 260, 724, 44, 26, '#7a4a30'); poly(c, '#fff', [252, 726, 282, 700, 312, 726]); box(c, 276, 732, 10, 12, '#ffd66b');
  }, (c, t) => {
    twinkle(c, t, 40, 400);
    ['rgba(60,255,160,.16)', 'rgba(90,200,255,.13)', 'rgba(190,110,255,.12)'].forEach((k, j) => {
      for (let x = -10; x < 400; x += 13) { const y = 130 + j * 55 + Math.sin(x / 70 + t * 0.7 + j * 2) * 46; box(c, x, y, 11, 120 + Math.sin(x / 31 - t + j) * 40, k, 6); }
    });
  }),
  theme('Bulan', 'The Moon', ['#3b3f63', '#171a30'], c => {
    sky(c, ['#02030c', '#0a0d24', '#1b1f40']); circ(c, 310, 175, 46, '#2f7fd8'); oval(c, 296, 162, 20, 13, '#3fae6a'); oval(c, 326, 192, 15, 9, '#3fae6a'); oval(c, 318, 150, 14, 5, 'rgba(255,255,255,.7)');
    hill(c, 690, 16, '#9a9fb5', 1); hill(c, 735, 10, '#767b92', 4);
    for (const [x, y, r] of [[70, 718, 30], [200, 752, 22], [330, 716, 38], [140, 778, 14]] as const) { oval(c, x, y, r, r * 0.34, '#5c6178'); oval(c, x, y + 3, r * 0.75, r * 0.2, '#848aa2'); }
    line(c, '#ddd', 3, [46, 700, 46, 620]); box(c, 47, 621, 42, 27, '#ff4d6d'); box(c, 47, 632, 42, 6, '#fff');
    circ(c, 258, 668, 15, '#f4f4fa'); box(c, 251, 662, 14, 10, '#35507a', 5); box(c, 246, 682, 25, 32, '#e4e4ee', 8); box(c, 248, 712, 8, 17, '#cfcfdc'); box(c, 261, 712, 8, 17, '#cfcfdc');
  }, (c, t) => {
    twinkle(c, t, 80, 620);
    const x = ((t * 24) % 520) - 60, y = 260 + Math.sin(t) * 12;
    oval(c, x, y, 24, 8, '#c9d0e8'); oval(c, x, y - 6, 11, 8, '#7ee8ff'); for (let i = -1; i <= 1; i++) circ(c, x + i * 12, y + 2, 2.2, Math.sin(t * 8 + i) > 0 ? '#ffd23a' : '#ff5fd2');
  }),
  theme('Galaksi', 'Galaxy', ['#3a2275', '#170c3c'], c => {
    sky(c, ['#05021a', '#1d0b4f', '#3b1272', '#0b0830']);
    for (const [x, y, r, k] of [[60, 190, 150, 'rgba(255,70,190,.28)'], [330, 420, 190, 'rgba(60,160,255,.26)'], [120, 660, 180, 'rgba(150,80,255,.3)']] as const) glow(c, x, y, r, k);
    circ(c, 306, 168, 36, '#ffb25a'); oval(c, 306, 158, 30, 6, '#e8863c'); c.strokeStyle = '#ffe2a8'; c.lineWidth = 5; c.beginPath(); c.ellipse(306, 170, 62, 15, -0.25, 0, TAU); c.stroke();
    circ(c, 66, 712, 62, '#4aa0d8'); circ(c, 48, 692, 15, '#3b86bd'); circ(c, 90, 728, 11, '#3b86bd');
  }, (c, t) => {
    twinkle(c, t, 90, 800);
    circ(c, 66 + Math.cos(t * 0.6) * 98, 712 + Math.sin(t * 0.6) * 30, 9, '#e8e4ff');
    const k = (t * 0.28) % 1; if (k < 0.35) line(c, 'rgba(255,255,255,.9)', 2.4, [380 - k * 800, 240 + k * 330, 420 - k * 800, 224 + k * 330]);
  }),
];

export const THEME_LEVELS = 20;
export const themeFor = (level: number): Theme => THEMES[Math.floor((level - 1) / THEME_LEVELS) % THEMES.length]!;
