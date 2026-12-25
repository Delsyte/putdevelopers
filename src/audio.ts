/**
 * Every sound is rendered once into a sample buffer and then simply played back.
 * Nothing is synthesised while the game runs, so weak phones do not crackle.
 */
import { save } from './data/save.js';
import { loadSong, type Song } from './media.js';
import { PACKS, renderPack } from './packs.js';
import { air, finish, hz, make, RATE, tone, type Partial_ } from './synth.js';
import { renderTrack, TRACKS } from './tracks.js';

export type Sfx = 'tap' | 'pick' | 'tick' | 'exit' | 'coin' | 'win' | 'lose' | 'boost' | 'buy' | 'deny' | 'unlock' | 'boom' | 'star';

const bell: Partial_[] = [[1, 1, 4], [2, 0.32, 7], [3, 0.12, 10]];
const soft: Partial_[] = [[1, 1, 3], [2, 0.15, 5]];
const wood: Partial_[] = [[1, 1, 6], [2.76, 0.25, 14]];

/** Exported for the test suite. */
export function render(name: Sfx, level = 0, pack = 'default'): Float32Array {
  if (PACKS[pack]) return renderPack(pack, name, level);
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

function toBuffer(data: Float32Array): AudioBuffer {
  const b = ac().createBuffer(1, data.length, RATE);
  b.getChannelData(0).set(data);
  return b;
}

function buffer(key: string, make: () => Float32Array): AudioBuffer {
  let b = cache.get(key);
  if (!b) cache.set(key, (b = toBuffer(make())));
  return b;
}

/** The sound pack in use; custom ones need the studio to be unlocked. */
const activePack = () => (save.studio && PACKS[save.pack] ? save.pack : 'default');

export function sfx(name: Sfx, level = 0, pack = activePack()): void {
  if (!save.settings.sfx || muted) return;
  if (name === 'tick') {
    const now = Date.now();
    if (now - lastTick < 70) return;
    lastTick = now;
  }
  const source = ac().createBufferSource();
  const lv = name === 'exit' || name === 'star' ? Math.min(level, 6) : 0;
  source.buffer = buffer(pack + name + lv, () => render(name, lv, pack));
  source.connect(sfxGain);
  source.start();
}

// ----- music: built-in loops, or the player's own song -----
let playing = '';
let song: Song | undefined;
let player: HTMLAudioElement | null = null;
/** A few seconds of another track, so it can be heard before choosing. */
let audition: { id: string; timer: number } | null = null;

function wanted(): string {
  if (audition) return audition.id;
  if (!save.settings.music) return '';
  if (!save.studio) return 'default';
  if (save.track === 'phone') return song ? 'phone' : 'default';
  return TRACKS[save.track] ? save.track : 'default';
}

function stopMusic(): void {
  music?.stop(); music = null;
  player?.pause();
  playing = '';
}

export function syncMusic(): void {
  const want = muted || !ctx ? '' : wanted();
  if (want === playing) return;
  stopMusic();
  if (!want) return;
  playing = want;
  if (want === 'phone') {
    if (!player) { player = new Audio(URL.createObjectURL(song!.blob)); player.loop = true; player.volume = 0.6; }
    // If the phone refuses (no tap yet, or a broken file), the next tap tries again.
    player.play().catch(() => { playing = ''; });
    return;
  }
  music = ac().createBufferSource();
  // Only the current loop is kept in memory.
  for (const key of cache.keys()) if (key.startsWith('music:') && key !== 'music:' + want) cache.delete(key);
  music.buffer = buffer('music:' + want, () => (want === 'default' ? renderMusic() : renderTrack(want)));
  music.loop = true;
  music.connect(musicGain);
  music.start();
}

export function preview(id: string | null, done?: () => void): void {
  if (audition) clearTimeout(audition.timer);
  audition = null;
  if (id) {
    void ac().resume();
    audition = { id, timer: window.setTimeout(() => { audition = null; syncMusic(); done?.(); }, 9000) };
  }
  syncMusic();
}

export const songName = () => song?.name ?? '';

/** Reads the saved song (at start-up, or after a new one is picked). */
export async function reloadSong(): Promise<string> {
  song = await loadSong();
  if (playing === 'phone') stopMusic();
  if (player) { URL.revokeObjectURL(player.src); player = null; }
  syncMusic();
  return song?.name ?? '';
}

/** Browsers only allow audio after a gesture. Common sounds are rendered ahead of time. */
export function unlockAudio(): void {
  void ac().resume();
  syncMusic();
  const pack = activePack();
  setTimeout(() => (['tap', 'pick', 'tick', 'exit', 'coin', 'buy'] as Sfx[]).forEach(n => buffer(pack + n + 0, () => render(n, 0, pack))), 200);
}

export function setMuted(m: boolean): void {
  muted = m;
  if (ctx) void (m ? ctx.suspend() : ctx.resume());
  if (m) player?.pause();
  if (playing === 'phone') playing = '';
  syncMusic();
}

export function buzz(ms: number | number[] = 12): void {
  if (save.settings.haptic) navigator.vibrate?.(ms);
}
