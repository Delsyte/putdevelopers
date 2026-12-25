/**
 * The built-in songs. Each is 16 bars (an A and a B part) with its own melody, chords, bass and drums.
 * Melody: eight steps per bar. 0-9, a, b, c = scale step (7 = one octave up), "." holds, "-" rests.
 */
import { finish, hz, make, rnd, RATE, tone, type Partial_ } from './synth.js';

interface Voice { partials: Partial_[]; vol: number; attack?: number; ring?: number; }
interface Track {
  bpm: number; swing?: number; root: number; scale: number[]; seventh?: boolean;
  chords: number[]; melody: string[];
  lead: Voice; comp?: Voice; arp?: Voice; bass: Voice; pad?: Voice;
  compAt: string; bassAt: string; kick: string; snare: string; hat: string; hiss?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const marimba: Partial_[] = [[1, 1, 3.5], [4, 0.2, 14]];
const glock: Partial_[] = [[1, 1, 3], [3, 0.28, 7], [5, 0.08, 12]];
const epiano: Partial_[] = [[1, 1, 2.2], [2, 0.35, 4], [3, 0.08, 7]];
const square: Partial_[] = [[1, 1, 0.8], [3, 0.33, 0.9], [5, 0.18, 1], [7, 0.1, 1.2]];
const flute: Partial_[] = [[1, 1, 0.9], [2, 0.12, 1.5], [3, 0.04, 2]];
const round: Partial_[] = [[1, 1, 2], [2, 0.3, 4]];
const warm: Partial_[] = [[1, 1, 0.8], [2, 0.2, 1.2]];

export const TRACKS: Record<string, Track> = {
  // Relaxed marimba
  santai: {
    bpm: 88, root: -4, scale: MAJOR, chords: [0, 4, 5, 3, 0, 4, 3, 4, 3, 4, 2, 5, 3, 4, 0, 0],
    melody: ['4.2.4.5.', '4...1...', '2.0.2.3.', '2...0.--', '4.2.4.7.', '6...4...', '5.3.5.7.', '6.5.4...',
      '7.5.3.5.', '6.4.1.4.', '6.4.2.4.', '5...2...', '3.5.7.9.', '8.6.4.6.', '7...4.2.', '0.....--'],
    lead: { partials: marimba, vol: 0.3, ring: 0.3 }, comp: { partials: epiano, vol: 0.06 }, bass: { partials: round, vol: 0.24 }, pad: { partials: warm, vol: 0.035, attack: 0.4 },
    compAt: '--x---x-', bassAt: '0---2---', kick: 'x---x---', snare: '--x---x-', hat: 'xxxxxxxx',
  },
  // Bouncy and bright
  ceria: {
    bpm: 118, root: 3, scale: MAJOR, chords: [0, 3, 4, 0, 0, 3, 4, 4, 5, 3, 0, 4, 5, 3, 4, 0],
    melody: ['02427.4.', '35753...', '46864.1.', '2420..--', '02427.9.', 'a875a...', '86486.8.', '4.4.6.8.',
      '9.775.7.', '97975...', 'a7537...', '97424.2.', '75975.c.', 'a.875.3.', '468b8.6.', '7.4.7.--'],
    lead: { partials: glock, vol: 0.24, ring: 0.2 }, comp: { partials: marimba, vol: 0.075 }, bass: { partials: round, vol: 0.26 },
    compAt: '-x-x-x-x', bassAt: '0-2-0-2-', kick: 'x---x-x-', snare: '--x---x-', hat: '-x-x-x-x',
  },
  // Lazy swung beat with seventh chords
  lofi: {
    bpm: 76, swing: 0.17, root: -9, scale: MAJOR, seventh: true, hiss: 0.006, chords: [1, 4, 0, 5, 1, 4, 0, 0, 3, 2, 1, 4, 3, 2, 1, 4],
    melody: ['5.7.8.a.', '8..6.4..', '6.4.2.4.', '2....0..', '5.7.8.c.', 'b..8.6..', '9.6.4...', '---2.4.6',
      '7..5.3..', '6..4.2..', '5.3.1.3.', '4...6.8.', 'a..7.5..', '9..6.4..', '8.7.5.3.', '4.......'],
    lead: { partials: epiano, vol: 0.2, ring: 0.45 }, comp: { partials: epiano, vol: 0.07, ring: 0.5 }, bass: { partials: round, vol: 0.28 },
    compAt: 'x----x--', bassAt: '0--0-2--', kick: 'x--x-x--', snare: '--x---x-', hat: 'xxxxxxxx',
  },
  // Retro game
  chiptune: {
    bpm: 140, root: 3, scale: MAJOR, chords: [0, 0, 5, 5, 3, 3, 4, 4, 0, 0, 5, 5, 3, 4, 0, 0],
    melody: ['0247-742', '0247.4..', '57950975', '9.7.5.--', '358a-a85', '358a.8..', '468b.864', '4.6.8.b.',
      '77-79.7.', 'c.9.7.4.', '99-9c.9.', 'a.9.7.5.', 'a8587.5.', 'b8684.6.', '7247c.b.', 'c...7.--'],
    lead: { partials: square, vol: 0.13 }, arp: { partials: square, vol: 0.04 }, bass: { partials: [[1, 1, 1], [3, 0.11, 1], [5, 0.04, 1]], vol: 0.25 },
    compAt: '--------', bassAt: '0o0o0o0o', kick: 'x---x---', snare: '--x---x-', hat: 'xxxxxxxx',
  },
  // Slow night flute
  malam: {
    bpm: 72, root: -12, scale: MINOR, chords: [0, 5, 2, 6, 0, 5, 3, 4, 0, 5, 2, 6, 0, 5, 6, 0],
    melody: ['7...9.b.', 'c..b9...', 'b...9...', 'a.9.8...', '7...b.c.', 'c..b9...', 'a..8.7..', '8...b...',
      'b...9.7.', 'c...9.7.', 'b...9.6.', 'a..8.6..', '9.7.b...', 'c.9.e...', 'd.b.8.6.', '7.......'],
    lead: { partials: flute, vol: 0.19, attack: 0.07, ring: 0.3 }, arp: { partials: glock, vol: 0.05, ring: 0.6 }, bass: { partials: round, vol: 0.22 }, pad: { partials: warm, vol: 0.06, attack: 0.9 },
    compAt: '--------', bassAt: '0-------', kick: 'x-------', snare: '--------', hat: '----x---',
  },
};

export const STEPS = '0123456789abcde';

export function renderTrack(id: string): Float32Array {
  const tr = TRACKS[id] ?? TRACKS.santai!;
  const step = 30 / tr.bpm, bar = step * 8, total = bar * tr.chords.length;
  const out = make(total);
  const cache = new Map<string, Float32Array>();

  /** Adds a ready-made sample, wrapping around so the loop is seamless. */
  const put = (sample: Float32Array, at: number) => {
    let j = Math.round(at * RATE) % out.length;
    for (let i = 0; i < sample.length; i++, j++) out[j % out.length]! += sample[i]!;
  };
  const sample = (key: string, sec: number, build: (b: Float32Array) => void) => {
    let s = cache.get(key);
    if (!s) { s = make(sec); build(s); cache.set(key, s); }
    return s;
  };
  const play = (v: Voice, semi: number, at: number, dur: number, name: string) => {
    const long = dur + (v.ring ?? 0.08);
    put(sample(`${name}:${semi}:${long.toFixed(3)}`, long, b => tone(b, { f: hz(tr.root + semi), dur: long, vol: v.vol, attack: v.attack, partials: v.partials })), at);
  };
  const degree = (d: number) => 12 * Math.floor(d / 7) + tr.scale[((d % 7) + 7) % 7]!;

  const kick = sample('kick', 0.16, b => tone(b, { f: 130, to: 45, dur: 0.15, vol: 0.34, partials: [[1, 1, 3]] }));
  const snare = sample('snare', 0.13, b => {
    let prev = 0;
    for (let i = 0; i < b.length; i++) { const n = rnd(); b[i] = (n - prev * 0.5) * 0.085 * Math.exp((-6 * i) / b.length); prev = n; }
    tone(b, { f: 190, to: 150, dur: 0.08, vol: 0.09 });
  });
  const hat = sample('hat', 0.04, b => {
    let prev = 0;
    for (let i = 0; i < b.length; i++) { const n = rnd(); b[i] = (n - prev) * 0.028 * Math.exp((-5 * i) / b.length); prev = n; }
  });

  tr.chords.forEach((root, n) => {
    const at = n * bar;
    const time = (i: number) => at + i * step + (i % 2 ? step * (tr.swing ?? 0) : 0);
    const chord = [0, 2, 4, ...(tr.seventh ? [6] : [])].map(k => degree(root + k));
    if (tr.pad) for (const s of chord) play(tr.pad, s, at, bar, 'pad');
    for (let i = 0; i < 8; i++) {
      if (tr.comp && tr.compAt[i] === 'x') for (const s of chord) play(tr.comp, s, time(i), step * 1.5, 'comp');
      if (tr.arp) play(tr.arp, chord[[0, 1, 2, 1][i % 4]!]! + 12, time(i), step * 0.8, 'arp');
      const bass = tr.bassAt[i]!;
      if (bass !== '-') {
        let held = 1;
        while (i + held < 8 && tr.bassAt[i + held] === '-') held++;
        const semi = bass === '2' ? degree(root + 4) : degree(root) + (bass === 'o' ? 12 : 0);
        play(tr.bass, semi - 24, time(i), step * held * 0.9, 'bass');
      }
      if (tr.kick[i] === 'x') put(kick, time(i));
      if (tr.snare[i] === 'x') put(snare, time(i));
      if (tr.hat[i] === 'x') put(hat, time(i));
      const note = tr.melody[n]![i]!, d = STEPS.indexOf(note);
      if (d < 0) continue;
      let held = 1;
      while (i + held < 8 && tr.melody[n]![i + held] === '.') held++;
      play(tr.lead, degree(d), time(i), step * held, 'lead');
    }
  });
  if (tr.hiss) for (let i = 0; i < out.length; i++) out[i]! += rnd() * tr.hiss;
  return finish(out, 0.38, 0.14, true);
}
