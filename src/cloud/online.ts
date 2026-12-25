/** Game features that live on the server. Every call fails softly: the game always works offline. */
import { ADS, ECONOMY } from '../config.js';
import { addCoins, setDoubleCoins } from '../data/economy.js';
import { BOOSTERS, exportSave, importSave, persist, save } from '../data/save.js';
import { cloudReady, currentSession, deleteDoc, ensureSession, getDoc, listDocs, setDoc, signIn, topDocs, type Doc } from './rest.js';

export const VERSION = 7;

export interface Live {
  maintenance: boolean;
  minVersion: number;
  announcement: string;
  adImage: string;
  adLink: string;
}
export const live: Live = { maintenance: false, minVersion: 0, announcement: '', adImage: '', adLink: '' };

export interface Tier { from: number; to: number; coins: number; adFreeDays: number; }
export interface GameEvent { id: string; title: string; start: number; end: number; tiers: Tier[]; type?: 'score' | 'double'; }
export interface Mail { id: string; title: string; coins: number; adFreeDays: number; booster: number; global: boolean; }

const LIVE_KEY = 'prisma-slide-live';
const num = (v: unknown, fallback: number, min = 0, max = 1e9) => (typeof v === 'number' && v >= min && v <= max ? v : fallback);

/** Applies what the admin panel saved on top of the built-in values. */
export function applyLive(d: Record<string, unknown>): void {
  live.maintenance = d.maintenance === true;
  live.minVersion = num(d.minVersion, 0);
  for (const k of ['announcement', 'adImage', 'adLink'] as const) live[k] = typeof d[k] === 'string' ? (d[k] as string) : '';
  const prices = (d.prices ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(ECONOMY.prices) as (keyof typeof ECONOMY.prices)[]) ECONOMY.prices[k] = num(prices[k], ECONOMY.prices[k]);
  ECONOMY.milestone = num(d.milestone, ECONOMY.milestone);
  ECONOMY.rewardedPerDay = num(d.rewardedPerDay, ECONOMY.rewardedPerDay, 0, 100);
  ECONOMY.rewardedCoins = [num(d.rewardedMin, ECONOMY.rewardedCoins[0]!), num(d.rewardedMax, ECONOMY.rewardedCoins[1]!)];
  const ads = (d.ads ?? {}) as Record<string, unknown>;
  if (typeof ads.testMode === 'boolean') ADS.testMode = ads.testMode;
  if (ads.network === 'startio' || ads.network === 'admob') ADS.network = ads.network;
  for (const slot of ['banner', 'interstitial', 'rewarded'] as const) {
    if (typeof ads[slot] === 'boolean') ADS.enabled[slot] = ads[slot] as boolean;
    const id = ads[slot + 'Id'];
    if (typeof id === 'string' && /^ca-app-pub-\d+\/\d+$/.test(id)) ADS.own[slot] = id;
  }
  const every = num(ads.every, 0, 1, 100);
  if (every) ADS.interstitialEvery = [every, every + 1];
}

export async function loadLive(): Promise<void> {
  try { applyLive(JSON.parse(localStorage.getItem(LIVE_KEY) ?? '{}')); } catch { /* first run */ }
  if (!cloudReady()) return;
  try {
    const d = await getDoc('config/live');
    if (!d) return;
    applyLive(d);
    localStorage.setItem(LIVE_KEY, JSON.stringify(d));
  } catch { /* keep the cached copy */ }
}

export const playerName = (): string => save.playerName || 'Pemain ' + (currentSession()?.uid.slice(0, 4).toUpperCase() ?? '');

// ----- events -----
export async function loadEvents(): Promise<GameEvent[]> {
  const all = await listDocs('events') as unknown as GameEvent[];
  setDoubleCoins(all.filter(e => e.type === 'double' && e.end > Date.now()).map(e => [e.start, e.end]));
  return all.filter(e => e.end > Date.now() - 2 * 86_400_000).sort((a, b) => a.end - b.end);
}
export const running = (e: GameEvent, now = Date.now()) => now >= e.start && now < e.end;

export const scores = (eventId: string): Promise<Doc[]> => topDocs(`events/${eventId}`, 'scores', 'score', 100);

/** Sends a Classic score to every running event it improves. */
export async function submitScore(score: number): Promise<void> {
  if (!cloudReady() || score <= 0) return;
  try {
    const { uid } = await ensureSession();
    for (const e of await loadEvents()) {
      if (!running(e) || e.type === 'double') continue;
      const mine = await getDoc(`events/${e.id}/scores/${uid}`);
      if (!mine || (mine.score as number) < score)
        await setDoc(`events/${e.id}/scores/${uid}`, { score, name: playerName(), at: Date.now() });
    }
  } catch { /* offline: the run still counts locally */ }
}

// ----- mail and codes -----
export async function loadMail(): Promise<Mail[]> {
  const { uid } = await ensureSession();
  const [own, all] = await Promise.all([listDocs(`players/${uid}/mail`), listDocs('gifts')]);
  const map = (d: Doc, global: boolean): Mail => ({
    id: d.id, global, title: String(d.title ?? ''), coins: num(d.coins, 0), adFreeDays: num(d.adFreeDays, 0, 0, 365), booster: num(d.booster, 0, 0, 99),
  });
  return [...own.map(d => map(d, false)), ...all.filter(d => !save.claimedMail.includes(d.id) && num(d.expires, Infinity, 0, Infinity) > Date.now()).map(d => map(d, true))];
}

function grantPrize(p: { coins: number; adFreeDays: number; booster: number }): void {
  if (p.adFreeDays) save.adFreeUntil = Math.max(Date.now(), save.adFreeUntil) + p.adFreeDays * 86_400_000;
  if (p.booster) for (const b of BOOSTERS) save.inventory[b] += p.booster;
  persist();
  if (p.coins) addCoins(p.coins);
}

export async function claimMail(m: Mail): Promise<void> {
  if (m.global) { if (save.claimedMail.includes(m.id)) return; save.claimedMail = [...save.claimedMail.slice(-99), m.id]; }
  else { const { uid } = await ensureSession(); await deleteDoc(`players/${uid}/mail/${m.id}`); }
  grantPrize(m);
  await syncSave(true);
}

export type Redeem = 'ok' | 'invalid' | 'used';
export async function redeem(raw: string): Promise<Redeem> {
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,20}$/.test(code)) return 'invalid';
  const { uid } = await ensureSession();
  const d = await getDoc(`codes/${code}`);
  if (!d || num(d.expires, Infinity, 0, Infinity) < Date.now()) return 'invalid';
  if (await getDoc(`codes/${code}/uses/${uid}`)) return 'used';
  await setDoc(`codes/${code}/uses/${uid}`, { at: Date.now() });
  grantPrize({ coins: num(d.coins, 0), adFreeDays: num(d.adFreeDays, 0, 0, 365), booster: num(d.booster, 0, 0, 99) });
  await syncSave(true);
  return 'ok';
}

// ----- cloud save -----
let lastSent = '', lastAt = 0;
export async function syncSave(force = false): Promise<void> {
  if (!cloudReady() || (!force && Date.now() - lastAt < 60_000)) return;
  const data = exportSave();
  if (data === lastSent) return;
  lastAt = Date.now();
  try {
    const { uid } = await ensureSession();
    await setDoc(`players/${uid}`, { name: playerName(), save: data, level: save.unlocked, updated: Date.now() });
    lastSent = data;
  } catch { /* try again later */ }
}

/** Log in on a new phone: the saved progress replaces what is here. */
export async function signInAndRestore(email: string, password: string): Promise<void> {
  await signIn(email, password);
  const { uid } = await ensureSession();
  const d = await getDoc(`players/${uid}`);
  if (typeof d?.save === 'string') importSave(d.save);
  lastSent = '';
}

// ----- invite friends -----
export const INVITE = { friend: 500, inviter: 1000, max: 20, level: 5, newUntil: 20 };
const codeOf = (uid: string) => uid.slice(0, 8).toUpperCase();

/** The player's own code, published so friends can use it. */
export async function myInviteCode(): Promise<string> {
  const { uid } = await ensureSession();
  const code = codeOf(uid);
  if (!await getDoc(`referrals/${code}`)) await setDoc(`referrals/${code}`, { uid });
  return code;
}

/** A new player types a friend's code. The reward comes after level 5. */
export async function enterInvite(raw: string): Promise<'ok' | 'invalid' | 'late'> {
  if (save.refDone || save.refPending || save.unlocked > INVITE.newUntil) return 'late';
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,8}$/.test(code)) return 'invalid';
  const { uid } = await ensureSession();
  const owner = await getDoc(`referrals/${code}`);
  if (!owner || owner.uid === uid) return 'invalid';
  save.refPending = code;
  persist();
  await finishInvite();
  return 'ok';
}

/** Records the invite once the friend has really played. Returns the coins won. */
export async function finishInvite(): Promise<number> {
  const code = save.refPending;
  if (!code || save.refDone || save.unlocked <= INVITE.level || !cloudReady()) return 0;
  try {
    const { uid } = await ensureSession();
    // "invited" can be written once per account, which stops repeat rewards.
    const before = await getDoc(`invited/${uid}`);
    if (!before) await setDoc(`invited/${uid}`, { code, at: Date.now() });
    else if (before.code !== code) { save.refPending = ''; save.refDone = true; persist(); return 0; }
    if (!await getDoc(`referrals/${code}/uses/${uid}`)) await setDoc(`referrals/${code}/uses/${uid}`, { at: Date.now() });
    save.refPending = ''; save.refDone = true; persist();
    addCoins(INVITE.friend);
    return INVITE.friend;
  } catch { return 0; }
}

/** Friends who joined with this player's code; pays for the new ones. */
export async function claimInvites(): Promise<{ friends: number; coins: number }> {
  const code = await myInviteCode();
  const uses = (await listDocs(`referrals/${code}/uses`)).slice(0, INVITE.max);
  const fresh = uses.filter(u => !save.refClaimed.includes(u.id)).slice(0, Math.max(0, INVITE.max - save.refClaimed.length));
  const coins = fresh.length * INVITE.inviter;
  if (fresh.length) {
    save.refClaimed = [...save.refClaimed, ...fresh.map(u => u.id)];
    persist();
    addCoins(coins);
    await syncSave(true);
  }
  return { friends: uses.length, coins };
}
