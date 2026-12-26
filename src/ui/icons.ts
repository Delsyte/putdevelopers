/** The game's own icon set (24x24). Used as SVG in menus and as Path2D on the board. */
interface Icon { d: string; stroke?: number; color?: string; }

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export const ICONS = {
  note: { d: 'M9 3l11-2v15a3.500 3 0 1 1-2.500-2.900V6L11.500 7.100V19a3.500 3 0 1 1-2.500-2.900Z' },
  coin: { d: circle(12, 12, 10), color: '#ffc93c' },
  star: { d: 'M12 2l3 6.3 6.9 1-5 4.8 1.200 6.900L12 17.7 5.9 21l1.2-6.9-5-4.8 6.9-1Z' },
  map: { d: 'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3ZM9 5.500v11l6 2.200v-11Z' },
  infinity: { d: 'M12 12c-2-3-3.500-4-5.500-4a4 4 0 1 0 0 8c2 0 3.500-1 5.500-4s3.500-4 5.500-4a4 4 0 1 1 0 8c-2 0-3.500-1-5.500-4Z', stroke: 2.8 },
  calendar: { d: 'M7 2h2v3h6V2h2v3h3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3ZM4 10v10h16V10ZM7 13h4v4H7Z' },
  cart: { d: 'M1 3h4l1 3h16l-3 10H8L5.500 6H3.500L1 5ZM9 17a2 2 0 1 0 .01 0ZM17 17a2 2 0 1 0 .01 0Z' },
  user: { d: circle(12, 7.5, 4.5) + 'M3 22c0-5 4-8 9-8s9 3 9 8Z' },
  gear: { d: 'M10 2h4l.5 3 2 1 2.800-1.700 2.400 3.400-2.200 2v2.600l2.400 2-2.400 3.500-2.800-1.400-2 1.200-.700 3.400h-4l-.7-3.400-2-1.200-2.800 1.400-2.400-3.500 2.400-2v-2.600l-2.200-2 2.400-3.400L7.500 6l2-1ZM12 8.500a3.500 3.500 0 1 0 .01 0Z' },
  snow: { d: 'M12 2v20M3.500 7l17 10M3.500 17l17-10M9 3.500l3 2.500 3-2.500M9 20.500l3-2.500 3 2.500', stroke: 2 },
  hammer: { d: 'M3 7l6-5 5 2 3 3-4 4-2-2-1 1 11 11-3 3L7 13l-1 1-4-4Z' },
  vortex: { d: 'M12 12a2 2 0 1 1 2 2c-3 0-5-2-5-4.500S11.500 5 14.500 5C19 5 21 8.500 21 12.500S17 21 12 21 3 17 3 12', stroke: 2.4 },
  magnet: { d: 'M3 3h6v9a3 3 0 0 0 6 0V3h6v9a9 9 0 0 1-18 0ZM3 7h6V5.500H3ZM15 7h6V5.500h-6Z' },
  undo: { d: 'M9 4 2.5 10 9 16v-4h5.5a3.5 3.5 0 0 1 0 7H10v3h4.5a6.5 6.5 0 0 0 0-13H9Z' },
  bulb: { d: 'M12 2a7 7 0 0 1 4 12.700V17H8v-2.300A7 7 0 0 1 12 2ZM8.500 18.500h7V20h-7ZM10 21h4v1.500h-4Z' },
  lock: { d: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10ZM9.500 10h5V7a2.500 2.500 0 0 0-5 0ZM12 13.500a2 2 0 0 0-1 3.700V19h2v-1.800a2 2 0 0 0-1-3.700Z' },
  key: { d: 'M8 6a6 6 0 1 0 5.700 8H16v3h3v-3h3v-4h-8.300A6 6 0 0 0 8 6ZM7 10a2 2 0 1 1-.01 0Z' },
  bomb: { d: circle(10.5, 14, 8) + 'M13 4.500l3-2.500 3 3-2.500 3ZM19 1h3v3h-3Z' },
  link: { d: 'M10 8H7a4 4 0 0 0 0 8h3M14 8h3a4 4 0 0 1 0 8h-3M8 12h8', stroke: 2.4 },
  shutter: { d: 'M3 3h18v4H3ZM4 9h16v3H4ZM4 14h16v3H4ZM5 19h14v2H5Z' },
  layers: { d: 'M12 2l10 5-10 5L2 7ZM4 11l8 4 8-4 2 1-10 5-10-5ZM4 16l8 4 8-4 2 1-10 5-10-5Z' },
  wall: { d: 'M2 4h9v5H2ZM13 4h9v5h-9ZM2 11h4v4H2ZM8 11h9v4H8ZM19 11h3v4h-3ZM2 17h9v4H2ZM13 17h9v4h-9Z' },
  arrowsH: { d: 'M1 12l6-6v4h10V6l6 6-6 6v-4H7v4Z' },
  arrowsV: { d: 'M12 1l6 6h-4v10h4l-6 6-6-6h4V7H6Z' },
  trophy: { d: 'M6 2h12v2h4v3a5 5 0 0 1-4.500 5 6 6 0 0 1-4.500 4v3h4v3H7v-3h4v-3a6 6 0 0 1-4.500-4A5 5 0 0 1 2 7V4h4ZM4 6v1a3 3 0 0 0 2 2.800V6ZM18 6v3.800A3 3 0 0 0 20 7V6Z' },
  gift: { d: 'M3 8h8v4H3ZM13 8h8v4h-8ZM4 13h7v9H4ZM13 13h7v9h-7ZM12 7C9 7 6 6 7 3.500S11 3 12 7c1-4 4-6 5-3.500S15 7 12 7Z' },
  ban: { d: circle(12, 12, 9) + 'M5.600 5.600l12.800 12.800', stroke: 2.6 },
  check: { d: 'M4 12l5 5L20 6', stroke: 3.4 },
  pause: { d: 'M6 4h4v16H6ZM14 4h4v16h-4Z' },
  play: { d: 'M7 4l13 8-13 8Z' },
  back: { d: 'M15 4l-8 8 8 8', stroke: 3.2 },
  pointer: { d: 'M9 2a1.800 1.800 0 0 1 1.800 1.800V10l7 1.500c1.500.4 2.200 1.500 2 3L18.800 22H10l-5-7.500c-.8-1.400.8-2.800 2.200-1.600V3.800A1.800 1.800 0 0 1 9 2Z' },
  home: { d: 'M12 3l10 8.500h-3V21h-5v-6h-4v6H5v-9.500H2Z' },
  mail: { d: 'M2 5h20v14H2ZM4 8.500V17h16V8.500l-8 5.500ZM5 7l7 4.800L19 7Z' },
  // Colour symbols for colour-blind players.
  dot: { d: circle(12, 12, 8) },
  diamond: { d: 'M12 2l9 10-9 10-9-10Z' },
  triangle: { d: 'M12 3l10 17H2Z' },
  square: { d: 'M4 4h16v16H4Z' },
  plus: { d: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z' },
  heart: { d: 'M12 21C5 15.500 2 12 2 8.200A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.200C22 12 19 15.500 12 21Z' },
  flower: { d: circle(12, 6, 4) + circle(18, 12, 4) + circle(12, 18, 4) + circle(6, 12, 4) },
} satisfies Record<string, Icon>;

export type IconName = keyof typeof ICONS;

export function svg(name: IconName): string {
  const i: Icon = ICONS[name];
  const paint = i.stroke
    ? `fill="none" stroke="${i.color ?? 'currentColor'}" stroke-width="${i.stroke}" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="${i.color ?? 'currentColor'}" fill-rule="evenodd"`;
  const rim = name === 'coin' ? '<circle cx="12" cy="12" r="6.5" fill="none" stroke="#d98e00" stroke-width="2"/><path d="M12 8.500v7" stroke="#fff3b8" stroke-width="2.4" stroke-linecap="round"/>' : '';
  return `<svg class="ico ico-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${i.d}" ${paint}/>${rim}</svg>`;
}

const cache = new Map<IconName, Path2D>();

export function drawIcon(c: CanvasRenderingContext2D, name: IconName, cx: number, cy: number, size: number, color: string): void {
  const i: Icon = ICONS[name];
  let path = cache.get(name);
  if (!path) cache.set(name, (path = new Path2D(i.d)));
  c.save();
  c.translate(cx - size / 2, cy - size / 2);
  c.scale(size / 24, size / 24);
  if (i.stroke) { c.strokeStyle = color; c.lineWidth = i.stroke; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(path); }
  else { c.fillStyle = color; c.fill(path, 'evenodd'); }
  c.restore();
}
