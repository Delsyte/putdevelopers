import { ECONOMY } from '../config.js';

export type Booster = 'freeze' | 'hammer' | 'vacuum' | 'magnet';
export const BOOSTERS: Booster[] = ['freeze', 'hammer', 'vacuum', 'magnet'];

export interface SaveData {
  coins: number;
  inventory: Record<Booster, number>;
  stars: Record<number, number>;
  unlocked: number;
  highScore: number;
  bestCombo: number;
  mostBlocks: number;
  leaderboard: { score: number; boards: number; date: string }[];
  totalBlocks: number;
  coinsEarned: number;
  streak: number;
  lastLogin: string;
  ads: { date: string; count: number };
  dailyDone: string;
  dailiesWon: number;
  removeAds: boolean;
  starterBought: boolean;
  achievements: string[];
  tutorialSeen: number[];
  /** Obstacles already explained. */
  seen: string[];
  /** Consent for analytics and crash reports; null = not asked yet. */
  telemetry: boolean | null;
  /** Ads are off until this time (event prize). */
  adFreeUntil: number;
  /** Star chests already opened. */
  chests: number;
  skin: string;
  fx: string;
  skins: string[];
  /** "Open custom music" bought; then a track and a sound pack can be chosen. */
  studio: boolean;
  track: string;
  pack: string;
  effects: string[];
  /** Invite code typed by a new player, sent once level 5 is done. */
  refPending: string;
  refDone: boolean;
  refClaimed: string[];
  playerName: string;
  claimedMail: string[];
  missions: { date: string; progress: Record<string, number>; claimed: string[] };
  settings: { music: boolean; sfx: boolean; haptic: boolean; notify: boolean; animate: boolean; lang: 'id' | 'en' };
}

// Same key as version 1, so existing progress carries over.
const KEY = 'prisma-slide-v1';

const fresh = (): SaveData => ({
  coins: ECONOMY.startCoins,
  inventory: { freeze: 0, hammer: 0, vacuum: 0, magnet: 0 },
  stars: {}, unlocked: 1, highScore: 0, bestCombo: 0, mostBlocks: 0, leaderboard: [],
  totalBlocks: 0, coinsEarned: 0, streak: 0, lastLogin: '', ads: { date: '', count: 0 },
  dailyDone: '', dailiesWon: 0, removeAds: false, starterBought: false, achievements: [], tutorialSeen: [],
  seen: [], telemetry: null,
  skin: 'classic', fx: 'shards', skins: [], effects: [], studio: false, track: 'default', pack: 'default', refPending: '', refDone: false, refClaimed: [],
  adFreeUntil: 0, chests: 0, playerName: '', claimedMail: [], missions: { date: '', progress: {}, claimed: [] },
  settings: { music: true, sfx: true, haptic: true, notify: true, animate: true, lang: typeof navigator !== 'undefined' && navigator.language?.startsWith('id') ? 'id' : 'en' },
});

/** Fills gaps and drops values of the wrong type. */
function merge(raw: unknown): SaveData {
  const base = fresh() as unknown as Record<string, unknown>;
  if (!raw || typeof raw !== 'object') return base as unknown as SaveData;
  const src = raw as Record<string, unknown>;
  for (const [k, def] of Object.entries(base)) {
    const v = src[k];
    if (v === undefined) continue;
    if (k === 'telemetry') { if (typeof v === 'boolean') base[k] = v; continue; }
    if (typeof v !== typeof def || Array.isArray(v) !== Array.isArray(def) || v === null) continue;
    base[k] = k === 'inventory' || k === 'settings' ? { ...(def as object), ...(v as object) } : v;
  }
  return base as unknown as SaveData;
}

function load(): SaveData {
  try { return merge(JSON.parse(localStorage.getItem(KEY) ?? 'null')); }
  catch { return fresh(); }
}

export const save: SaveData = load();

export function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
}

export function resetSave(): void {
  Object.assign(save, fresh(), { removeAds: save.removeAds, starterBought: save.starterBought, telemetry: save.telemetry });
  persist();
}

export const exportSave = (): string => 'PS1:' + btoa(JSON.stringify(save));

export function importSave(code: string): boolean {
  try {
    const text = code.trim();
    if (!text.startsWith('PS1:')) return false;
    const raw = JSON.parse(atob(text.slice(4)));
    if (typeof raw?.coins !== 'number') return false;
    Object.assign(save, merge(raw), { removeAds: save.removeAds, starterBought: save.starterBought, telemetry: save.telemetry });
    persist();
    return true;
  } catch { return false; }
}

export const noAds = (): boolean => save.removeAds || Date.now() < save.adFreeUntil;

/** Local calendar day, YYYY-MM-DD. */
export function today(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
