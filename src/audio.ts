/**
 * Every sound is rendered once into a sample buffer and then simply played back.
 * Nothing is synthesised while the game runs, so weak phones do not crackle.
 */
import { save } from './data/save.js';

const RATE = 32000;
export type Sfx = 'tap' | 'pick' | 'tick' | 'exit' | 'coin' | 'win' | 'lose' | 'boost' | 'buy' | 'deny' | 'unlock' | 'boom' | 'star';

const hz = (semi: number) => 440 * 2 ** (semi / 12);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

interface Tone { f: number; at?: number; dur: number; vol: number; to?: number; attack?: number; partials?: [number, number, number][]; }

/** Adds a tone. `partials` = [frequency ratio, level, decay speed]. `wrap` folds tails back for loops. */
function tone(buf: Float32Array, t: Tone, wrap = false): void {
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
function air(buf: Float32Array, at: number, dur: number, from: number, to: number, vol: number): void {
  const start = Math.round(at * RATE), len = Math.round(dur * RATE);
  let low = 0, band = 0;
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const k = i / len, f = 2 * Math.sin((Math.PI * Math.min(from * (to / from) ** k, RATE / 7)) / RATE);
    low += f * band;
    band += f * (rnd() - low - 0.8 * band);
    buf[start + i]! += band * vol * Math.sin(Math.PI * k) ** 1.5;
  }
}

const bell: [number, number, number][] = [[1, 1, 4], [2, 0.32, 7], [3, 0.12, 10]];
const soft: [number, number, number][] = [[1, 1, 3], [2, 0.15, 5]];
const wood: [number, number, number][] = [[1, 1, 6], [2.76, 0.25, 14]];

/** Gentle echo, then a peak limit so nothing ever clips. */
function finish(buf: Float32Array, peak: number, echo = 0.18, wrap = false): Float32Array {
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

const make = (sec: number) => new Float32Array(Math.round(sec * RATE));

/** Exported for the test suite. */
export function render(name: Sfx, level = 0): Float32Array {
  const run = (sec: number, peak: number, build: (b: Float32Array) => void, echo?: number) => { const b = make(sec); build(b); return finish(b, peak, echo); };
  switch (name) {
    case 'tap': return run(0.12, 0.22, b => tone(b, { f: 620, to: 500, dur: 0.07, vol: 1, partials: wood }), 0);
    case 'pick': return run(0.2, 0.28, b => tone(b, { f: 392, to: 587, dur: 0.13, vol: 1, partials: soft }), 0.05);
    case 'tick': return run(0.08, 0.2, b => tone(b, { f: 300, to: 220, dur: 0.05, vol: 1, partials: wood }), 0);
    case 'exit': return run(1, 0.55, b => {
      const base = 3 + Math.min(level, 6) * 2;
      air(b, 0, 0.3, 500, 3200, 0.2);
      [0, 4, 7, 12].forEach((s, i) => tone(b, { f: hz(base + s - 12), at: i * 0.05, dur: 0.6, vol: 0.5, partials: bell }));
    });
    case 'coin': return run(0.7, 0.4, b => { tone(b, { f: hz(14), dur: 0.14, vol: 0.7, partials: bell }); tone(b, { f: hz(19), at: 0.07, dur: 0.5, vol: 1, partials: bell }); });
    case 'buy': return run(1, 0.5, b => {
      [7, 11, 14, 19].forEach((s, i) => tone(b, { f: hz(s), at: i * 0.065, dur: 0.55, vol: 0.6, partials: bell }));
      air(b, 0.2, 0.4, 2500, 4200, 0.05);
    });
    case 'star': return run(0.9, 0.45, b => { tone(b, { f: hz(7 + level * 4), dur: 0.8, vol: 1, partials: bell }); tone(b, { f: hz(19 + level * 4), at: 0.05, dur: 0.5, vol: 0.3, partials: bell }); });
    case 'win': return run(2.4, 0.6, b => {
      [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone(b, { f: hz(3 + s - 12), at: i * 0.09, dur: 0.6, vol: 0.5, partials: bell }));
      [0, 4, 7, 12].forEach(s => tone(b, { f: hz(3 + s - 12), at: 0.74, dur: 1.5, vol: 0.28, attack: 0.04, partials: soft }));
    });
    case 'lose': return run(1.4, 0.4, b => [3, 0, -4, -9].forEach((s, i) => tone(b, { f: hz(s - 12), at: i * 0.18, dur: 0.6, vol: 0.8, partials: soft })));
    case 'boost': return run(0.8, 0.45, b => { air(b, 0, 0.55, 300, 3800, 0.3); tone(b, { f: 220, to: 880, dur: 0.5, vol: 0.5, attack: 0.05, partials: soft }); });
    case 'deny': return run(0.3, 0.3, b => { tone(b, { f: 233, dur: 0.1, vol: 1, partials: soft }); tone(b, { f: 185, at: 0.1, dur: 0.14, vol: 1, partials: soft }); }, 0);
    case 'unlock': return run(0.6, 0.4, b => { tone(b, { f: 880, dur: 0.06, vol: 0.6, partials: wood }); tone(b, { f: hz(10), at: 0.08, dur: 0.4, vol: 1, partials: bell }); });
    case 'boom': return run(1.1, 0.7, b => { air(b, 0, 0.8, 900, 90, 0.5); tone(b, { f: 110, to: 38, dur: 0.8, vol: 1 }); });
  }
}

// ----- music: a calm eight-chord loop rendered once -----
const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5], [0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];

export function renderMusic(): Float32Array {
  const beat = 0.3, bar = beat * 8, buf = make(bar * CHORDS.length);
  CHORDS.forEach((chord, c) => {
    const at = c * bar;
    for (const s of chord) tone(buf, { f: hz(s - 9), at, dur: bar * 1.25, vol: 0.09, attack: 0.5, partials: [[1, 1, 1.4]] }, true);
    tone(buf, { f: hz(chord[0]! - 33), at, dur: bar, vol: 0.2, attack: 0.04, partials: soft }, true);
    for (let i = 0; i < 8; i++) tone(buf, { f: hz(chord[ARP[(i + c) % 8]!]! + 3), at: at + i * beat, dur: 0.7, vol: i % 2 ? 0.05 : 0.09, partials: bell }, true);
  });
  return finish(buf, 0.32, 0.22, true);
}

let ctx: AudioContext | null = null;
let musicGain: GainNode, sfxGain: GainNode;
let music: AudioBufferSourceNode | null = null;
let muted = false, lastTick = 0;
const cache = new Map<string, AudioBuffer>();

function ac(): AudioContext {
  if (ctx) return ctx;
  // "playback" asks for a bigger output buffer, which avoids dropouts on Android.
  ctx = new AudioContext({ latencyHint: 'playback' });
  sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.6; musicGain.connect(ctx.destination);
  return ctx;
}

function buffer(key: string, make: () => Float32Array): AudioBuffer {
  let b = cache.get(key);
  if (!b) {
    const data = make();
    b = ac().createBuffer(1, data.length, RATE);
    b.getChannelData(0).set(data);
    cache.set(key, b);
  }
  return b;
}

export function sfx(name: Sfx, level = 0): void {
  if (!save.settings.sfx || muted) return;
  if (name === 'tick') {
    const now = Date.now();
    if (now - lastTick < 70) return;
    lastTick = now;
  }
  const source = ac().createBufferSource();
  const lv = name === 'exit' || name === 'star' ? Math.min(level, 6) : 0;
  source.buffer = buffer(name + lv, () => render(name, lv));
  source.connect(sfxGain);
  source.start();
}

export function syncMusic(): void {
  const want = save.settings.music && !muted && !!ctx;
  if (want && !music) {
    music = ac().createBufferSource();
    music.buffer = buffer('music', renderMusic);
    music.loop = true;
    music.connect(musicGain);
    music.start();
  }
  if (!want && music) { music.stop(); music = null; }
}

/** Browsers only allow audio after a gesture. Common sounds are rendered ahead of time. */
export function unlockAudio(): void {
  void ac().resume();
  syncMusic();
  setTimeout(() => (['tap', 'pick', 'tick', 'exit', 'coin', 'buy'] as Sfx[]).forEach(n => buffer(n + 0, () => render(n))), 200);
}

export function setMuted(m: boolean): void {
  muted = m;
  if (ctx) void (m ? ctx.suspend() : ctx.resume());
  syncMusic();
}

export function buzz(ms: number | number[] = 12): void {
  if (save.settings.haptic) navigator.vibrate?.(ms);
}
