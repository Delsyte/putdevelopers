/** Small offline synthesiser shared by the sound effects and the music tracks. */
export const RATE = 32000;

export const hz = (semi: number) => 440 * 2 ** (semi / 12);
let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

export type Partial_ = [number, number, number];
export interface Tone { f: number; at?: number; dur: number; vol: number; to?: number; attack?: number; partials?: Partial_[]; }

/** Adds a tone. `partials` = [frequency ratio, level, decay speed]. `wrap` folds tails back for loops. */
export function tone(buf: Float32Array, t: Tone, wrap = false): void {
  const start = Math.round((t.at ?? 0) * RATE), len = Math.round(t.dur * RATE);
  const attack = Math.max(0.004, t.attack ?? 0.006) * RATE, release = Math.min(len / 3, 0.03 * RATE);
  for (const [ratio, level, decay] of t.partials ?? [[1, 1, 4]]) {
    let phase = 0;
    for (let i = 0; i < len; i++) {
      let j = start + i;
      if (j >= buf.length) { if (!wrap) break; j -= buf.length; }
      const k = i / len;
      const f = t.to ? t.f * (t.to / t.f) ** k : t.f;
      phase += (2 * Math.PI * f * ratio) / RATE;
      const env = Math.min(1, i / attack) * Math.exp(-decay * k) * Math.min(1, (len - i) / release);
      buf[j]! += Math.sin(phase) * env * level * t.vol;
    }
  }
}

/** Filtered noise sweep for whooshes and clicks. */
export function air(buf: Float32Array, at: number, dur: number, from: number, to: number, vol: number): void {
  const start = Math.round(at * RATE), len = Math.round(dur * RATE);
  let low = 0, band = 0;
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const k = i / len, f = 2 * Math.sin((Math.PI * Math.min(from * (to / from) ** k, RATE / 7)) / RATE);
    low += f * band;
    band += f * (rnd() - low - 0.8 * band);
    buf[start + i]! += band * vol * Math.sin(Math.PI * k) ** 1.5;
  }
}

/** Gentle echo, then a peak limit so nothing ever clips. */
export function finish(buf: Float32Array, peak: number, echo = 0.18, wrap = false): Float32Array {
  const dry = buf.slice();
  for (const [sec, gain] of [[0.061, 1], [0.097, 0.7], [0.143, 0.5]] as const) {
    const d = Math.round(sec * RATE);
    for (let i = 0; i < buf.length; i++) {
      const j = i - d;
      if (j >= 0) buf[i]! += dry[j]! * echo * gain;
      else if (wrap) buf[i]! += dry[j + buf.length]! * echo * gain;
    }
  }
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? peak / max : 1;
  for (let i = 0; i < buf.length; i++) buf[i]! *= k;
  return buf;
}

export const make = (sec: number) => new Float32Array(Math.round(sec * RATE));
