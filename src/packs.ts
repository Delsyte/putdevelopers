/** Alternative sound-effect packs: the same game events, each with its own instrument and little tunes. */
import { air, finish, hz, make, tone, type Partial_ } from './synth.js';
import type { Sfx } from './audio.js';

/** [semitone, start seconds, length seconds, volume] */
type Note = [number, number, number, number?];
interface Pack { partials: Partial_[]; shift: number; bend?: number; echo: number; click?: boolean; tunes: Record<Sfx, Note[]>; }

const run = (semis: number[], gap: number, len: number, start = 0): Note[] => semis.map((s, i) => [s, start + i * gap, len]);

export const PACKS: Record<string, Pack> = {
  kristal: {
    partials: [[1, 1, 3.5], [2.76, 0.3, 6], [5.4, 0.12, 9]], shift: 12, echo: 0.3,
    tunes: {
      tap: [[7, 0, 0.1]], pick: run([0, 7], 0.04, 0.2), tick: [[-5, 0, 0.06, 0.6]], exit: run([0, 4, 7, 11, 14, 19], 0.04, 0.6),
      coin: run([14, 21], 0.07, 0.45), win: [...run([0, 4, 7, 12, 11, 7, 12, 16], 0.11, 0.6), ...run([19, 16, 19, 24], 0.14, 1, 0.92)],
      lose: run([7, 3, 0, -5], 0.2, 0.7), boost: run([-12, -5, 0, 7, 12, 19], 0.06, 0.4), buy: run([7, 12, 16, 19, 24], 0.07, 0.6),
      deny: run([-5, -11], 0.11, 0.2), unlock: run([2, 9, 14], 0.06, 0.4), boom: run([-20, -24, -27], 0.07, 0.8), star: run([7, 14], 0.06, 0.7),
    },
  },
  kayu: {
    partials: [[1, 1, 7], [4, 0.24, 16], [10, 0.05, 30]], shift: 0, echo: 0.08, click: true,
    tunes: {
      tap: [[5, 0, 0.09]], pick: run([0, 7], 0.05, 0.14), tick: [[-9, 0, 0.06, 0.8]], exit: run([0, 4, 7, 4, 12], 0.07, 0.3),
      coin: run([12, 19], 0.08, 0.3), win: [...run([0, 0, 7, 7, 9, 9, 7], 0.12, 0.3), ...run([5, 7, 9, 12], 0.09, 0.45, 0.96)],
      lose: run([4, 2, 0, -5], 0.19, 0.4), boost: run([-12, -10, -8, -5, -3, 0, 4, 7], 0.05, 0.2), buy: run([0, 7, 4, 12, 16], 0.08, 0.35),
      deny: run([-10, -10], 0.12, 0.14), unlock: run([-2, 10], 0.09, 0.25), boom: run([-24, -26, -29, -31], 0.09, 0.4), star: run([4, 12], 0.07, 0.4),
    },
  },
  gelembung: {
    partials: [[1, 1, 3], [2, 0.1, 5]], shift: 0, bend: 1.7, echo: 0.16,
    tunes: {
      tap: [[0, 0, 0.08]], pick: [[-5, 0, 0.12]], tick: [[-12, 0, 0.05, 0.7]], exit: run([-7, -3, 0, 5, 9], 0.065, 0.14),
      coin: run([7, 12], 0.08, 0.13), win: [...run([-5, 0, 4, 0, 7, 4, 9], 0.12, 0.16), ...run([12, 7, 12, 16], 0.1, 0.2, 0.96)],
      lose: run([0, -3, -7, -12], 0.2, 0.25), boost: run([-19, -12, -7, 0, 5, 12], 0.07, 0.13), buy: run([-5, 0, 4, 7, 12], 0.08, 0.15),
      deny: run([-14, -17], 0.11, 0.14), unlock: run([0, 12], 0.09, 0.15), boom: run([-24, -28, -31], 0.08, 0.3), star: run([0, 9], 0.08, 0.18),
    },
  },
  bit8: {
    partials: [[1, 1, 0.6], [3, 0.33, 0.7], [5, 0.19, 0.8], [7, 0.12, 0.9]], shift: 0, echo: 0.04,
    tunes: {
      tap: [[12, 0, 0.04]], pick: run([0, 12], 0.035, 0.045), tick: [[-12, 0, 0.03, 0.7]], exit: run([0, 4, 7, 12, 16, 19, 24], 0.038, 0.06),
      coin: [[11, 0, 0.07], [16, 0.07, 0.25]], win: [...run([0, 0, 0, 0, -4, -2, 0], 0.11, 0.1), ...run([-2, 0], 0.11, 0.5, 0.77), ...run([12, 16, 19, 24], 0.07, 0.1, 1.05)],
      lose: run([7, 6, 5, 4, 3, -5], 0.11, 0.12), boost: run([-12, -8, -5, 0, 4, 7, 12, 16, 19], 0.035, 0.05), buy: run([0, 7, 12, 7, 12, 19], 0.065, 0.08),
      deny: run([-12, -13], 0.09, 0.09), unlock: run([0, 5, 9, 12], 0.05, 0.07), boom: run([-24, -30, -27, -34, -36], 0.07, 0.12), star: run([4, 11, 16], 0.05, 0.1),
    },
  },
};

const PEAK: Partial<Record<Sfx, number>> = { tap: 0.22, pick: 0.26, tick: 0.16, exit: 0.5, win: 0.55, boom: 0.65, deny: 0.28 };

export function renderPack(id: string, name: Sfx, level: number): Float32Array {
  const p = PACKS[id] ?? PACKS.kristal!;
  const tune = p.tunes[name];
  const lift = name === 'exit' ? Math.min(level, 6) * 2 : name === 'star' ? level * 4 : 0;
  const buf = make(Math.max(...tune.map(n => n[1] + n[2])) + 0.2);
  for (const [semi, at, dur, vol = 1] of tune) {
    const f = hz(semi + lift + p.shift);
    tone(buf, { f: p.bend ? f / Math.sqrt(p.bend) : f, to: p.bend ? f * Math.sqrt(p.bend) : undefined, at, dur, vol: vol * 0.6, partials: p.partials });
    if (p.click) air(buf, at, 0.012, 3000, 2000, 0.12);
  }
  if (name === 'exit' || name === 'boost') air(buf, 0, 0.3, 500, 3200, 0.08);
  if (name === 'boom') air(buf, 0, Math.min(0.6, buf.length / 32000), 900, 90, 0.45);
  return finish(buf, PEAK[name] ?? 0.4, p.echo);
}
