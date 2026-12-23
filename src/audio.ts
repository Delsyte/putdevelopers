/**
 * All sound is designed in code with WebAudio (no audio files to license):
 * FM bells, filtered noise and a generated reverb through a master compressor.
 */
import { save } from './data/save.js';

let ctx: AudioContext | null = null;
let master: AudioNode, wet: GainNode, musicBus: GainNode, noise: AudioBuffer;
let timer = 0, step = 0, nextAt = 0, muted = false;

function ac(): AudioContext {
  if (ctx) return ctx;
  ctx = new AudioContext();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = comp;

  const rate = ctx.sampleRate;
  const tail = ctx.createBuffer(2, rate * 1.6, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  const verb = ctx.createConvolver();
  verb.buffer = tail;
  wet = ctx.createGain(); wet.gain.value = 0.28;
  wet.connect(verb).connect(comp);

  noise = ctx.createBuffer(1, rate, rate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

  musicBus = ctx.createGain(); musicBus.gain.value = 0.55;
  musicBus.connect(comp); musicBus.connect(wet);
  return ctx;
}

function envelope(at: number, attack: number, dur: number, vol: number, out: AudioNode, reverb: boolean): GainNode {
  const g = ac().createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.connect(out);
  if (reverb) g.connect(wet);
  return g;
}

interface Voice { type?: OscillatorType; vol?: number; attack?: number; to?: number; fm?: number; out?: AudioNode; dry?: boolean; }

/** `fm` adds a modulator at that frequency ratio, giving bell and marimba timbres. */
function note(freq: number, at: number, dur: number, v: Voice = {}): void {
  const a = ac(), o = a.createOscillator();
  o.type = v.type ?? 'sine';
  o.frequency.setValueAtTime(freq, at);
  if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, at + dur);
  if (v.fm) {
    const m = a.createOscillator(), depth = a.createGain();
    m.frequency.value = freq * v.fm;
    depth.gain.setValueAtTime(freq * 1.6, at);
    depth.gain.exponentialRampToValueAtTime(1, at + dur * 0.6);
    m.connect(depth).connect(o.frequency);
    m.start(at); m.stop(at + dur);
  }
  o.connect(envelope(at, v.attack ?? 0.006, dur, v.vol ?? 0.16, v.out ?? master, !v.dry));
  o.start(at); o.stop(at + dur + 0.02);
}

function hiss(at: number, dur: number, from: number, to: number, vol: number, q = 1.2, out: AudioNode = master): void {
  const a = ac(), src = a.createBufferSource(), f = a.createBiquadFilter();
  src.buffer = noise;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  src.connect(f).connect(envelope(at, Math.min(0.03, dur / 3), dur, vol, out, true));
  src.start(at); src.stop(at + dur + 0.02);
}

export type Sfx = 'tap' | 'pick' | 'tick' | 'exit' | 'coin' | 'win' | 'lose' | 'boost' | 'deny' | 'unlock' | 'boom' | 'star';

const hz = (semi: number) => 440 * 2 ** (semi / 12);

export function sfx(name: Sfx, level = 0): void {
  if (!save.settings.sfx || muted) return;
  const t = ac().currentTime;
  switch (name) {
    case 'tap': note(880, t, 0.09, { fm: 3.5, vol: 0.09 }); hiss(t, 0.03, 4000, 2500, 0.06); break;
    case 'pick': note(330, t, 0.12, { to: 520, vol: 0.14 }); note(990, t, 0.08, { vol: 0.05 }); break;
    case 'tick': hiss(t, 0.035, 1800, 900, 0.09, 4); note(210, t, 0.05, { type: 'triangle', vol: 0.07, dry: true }); break;
    case 'exit': {
      hiss(t, 0.34, 500, 6000, 0.16);
      const base = 3 + Math.min(level, 6) * 2;
      [0, 4, 7, 12, 16].forEach((s, i) => note(hz(base + s - 12), t + i * 0.045, 0.5, { fm: 2, vol: 0.1 }));
      note(110, t, 0.18, { to: 55, vol: 0.22, dry: true });
      break;
    }
    case 'coin': note(hz(14), t, 0.16, { fm: 3.01, vol: 0.09 }); note(hz(19), t + 0.07, 0.5, { fm: 3.01, vol: 0.11 }); break;
    case 'star': note(hz(7 + level * 4), t, 0.7, { fm: 2, vol: 0.14 }); hiss(t, 0.2, 5000, 9000, 0.05); break;
    case 'win':
      [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => note(hz(3 + s - 12), t + i * 0.085, 0.6, { fm: 2, vol: 0.11 }));
      [0, 4, 7, 12].forEach(s => note(hz(3 + s - 24), t + 0.7, 1.4, { type: 'triangle', vol: 0.09, attack: 0.05 }));
      break;
    case 'lose': [3, 0, -4, -9].forEach((s, i) => note(hz(s - 12), t + i * 0.17, 0.55, { type: 'triangle', vol: 0.13 })); break;
    case 'boost': hiss(t, 0.5, 200, 5000, 0.18); note(180, t, 0.45, { to: 1100, fm: 1.5, vol: 0.09 }); break;
    case 'deny': note(150, t, 0.1, { type: 'square', vol: 0.05 }); note(120, t + 0.09, 0.14, { type: 'square', vol: 0.05 }); break;
    case 'unlock': hiss(t, 0.06, 3000, 2000, 0.14, 5); note(hz(10), t + 0.08, 0.4, { fm: 4, vol: 0.1 }); break;
    case 'boom': hiss(t, 0.9, 900, 60, 0.5, 0.5); note(90, t, 0.7, { to: 30, vol: 0.4 }); break;
  }
}

// ----- music: a slow four-chord loop with pad, arpeggio and soft kick -----
const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];

function schedule(): void {
  const a = ac();
  if (nextAt < a.currentTime) nextAt = a.currentTime + 0.05;
  while (nextAt < a.currentTime + 0.5) {
    const chord = CHORDS[Math.floor(step / 16) % 4]!;
    const out = musicBus;
    if (step % 16 === 0) {
      for (const s of chord) note(hz(s - 9), nextAt, 4.6, { vol: 0.022, attack: 1.2, out, dry: true });
      note(hz(chord[0]! - 33), nextAt, 3.5, { vol: 0.07, attack: 0.05, out, dry: true });
    }
    if (step % 2 === 0) note(hz(chord[ARP[(step / 2) % 8]!]! + 3), nextAt, 0.6, { fm: 2, vol: 0.022, out, dry: true });
    if (step % 8 === 0) note(120, nextAt, 0.14, { to: 45, vol: 0.08, out, dry: true });
    if (step % 4 === 2) hiss(nextAt, 0.04, 8000, 7000, 0.012, 2, out);
    nextAt += 0.27;
    step++;
  }
}

export function syncMusic(): void {
  const want = save.settings.music && !muted && !!ctx;
  if (want && !timer) timer = window.setInterval(schedule, 120);
  if (!want && timer) { clearInterval(timer); timer = 0; }
}

/** Browsers only allow audio after a gesture. */
export function unlockAudio(): void {
  void ac().resume();
  syncMusic();
}

export function setMuted(m: boolean): void {
  muted = m;
  if (ctx) void (m ? ctx.suspend() : ctx.resume());
  syncMusic();
}

export function buzz(ms: number | number[] = 12): void {
  if (save.settings.haptic) navigator.vibrate?.(ms);
}
