/** Draws a theme behind the board. The still art is cached, so each frame only copies it and adds the moving parts. */
import { save } from '../data/save.js';
import type { Theme } from './themes.js';

export function mountScenery(canvas: HTMLCanvasElement, theme: Theme): () => void {
  const c = canvas.getContext('2d')!;
  const cache = document.createElement('canvas');
  const moving = save.settings.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, key = '';
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // Scenery drifts slowly, so a low frame rate keeps the phone free for the board.
    if (key && now - last < 80) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(1.25, window.devicePixelRatio || 1);
    const s = Math.max(w / 390, h / 800);
    const place = (x: CanvasRenderingContext2D) => x.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w - 390 * s) / 2, dpr * (h - 800 * s));
    if (key !== `${w}x${h}`) {
      key = `${w}x${h}`;
      canvas.width = cache.width = Math.round(w * dpr);
      canvas.height = cache.height = Math.round(h * dpr);
      const back = cache.getContext('2d')!;
      place(back);
      theme.still(back);
    } else if (!moving) return;
    last = now;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cache, 0, 0);
    place(c);
    theme.live(c, moving ? now / 1000 : 3);
    // A soft shade keeps the score and buttons readable on bright skies.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = 'rgba(12,8,36,.14)';
    c.fillRect(0, 0, canvas.width, canvas.height);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
