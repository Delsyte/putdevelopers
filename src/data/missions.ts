/** Three daily missions. Progress is counted on the device. */
import { addCoins, boosted } from './economy.js';
import { persist, save, today } from './save.js';

export type MissionKey = 'blocks' | 'levels' | 'boost';
export const MISSIONS: { key: MissionKey; goal: number; coins: number }[] = [
  { key: 'blocks', goal: 30, coins: 60 },
  { key: 'levels', goal: 3, coins: 80 },
  { key: 'boost', goal: 1, coins: 40 },
];

function current() {
  if (save.missions.date !== today()) save.missions = { date: today(), progress: {}, claimed: [] };
  return save.missions;
}

export function progress(key: MissionKey, n = 1): void {
  const m = current();
  m.progress[key] = (m.progress[key] ?? 0) + n;
  persist();
}

export function missionState() {
  const m = current();
  return MISSIONS.map(x => {
    const value = Math.min(x.goal, m.progress[x.key] ?? 0);
    return { ...x, value, claimed: m.claimed.includes(x.key), ready: value >= x.goal && !m.claimed.includes(x.key) };
  });
}

export const missionsReady = () => missionState().filter(m => m.ready).length;

export function claimMission(key: MissionKey): number {
  const m = missionState().find(x => x.key === key);
  if (!m?.ready) return 0;
  current().claimed.push(key);
  addCoins(boosted(m.coins));
  return m.coins;
}
