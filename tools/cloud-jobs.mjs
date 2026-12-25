// Runs on GitHub Actions: sends queued notifications, pays event prizes and
// starts the next round of repeating events. Needs FIREBASE_SERVICE_ACCOUNT.
import { createSign } from 'node:crypto';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.log('FIREBASE_SERVICE_ACCOUNT not set: nothing to do'); process.exit(0); }
const account = JSON.parse(raw);
const DB = `${process.env.FIRESTORE_BASE ?? 'https://firestore.googleapis.com/v1'}/projects/${account.project_id}/databases/(default)/documents`;
const FCM = `${process.env.FCM_BASE ?? 'https://fcm.googleapis.com/v1'}/projects/${account.project_id}/messages:send`;

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const url = process.env.TOKEN_URL ?? 'https://oauth2.googleapis.com/token';
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: account.client_email, aud: url, iat: now, exp: now + 3000,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging' })}`;
  const jwt = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url')}`;
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!res.ok) throw new Error('token: ' + await res.text());
  return (await res.json()).access_token;
}
const token = await accessToken();
async function http(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${await res.text()}`);
  return res.json();
}

const enc = v => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) }
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const dec = v => 'integerValue' in v ? Number(v.integerValue) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(dec)
  : 'mapValue' in v ? plain(v.mapValue.fields) : Object.values(v)[0];
const plain = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
const toDoc = d => ({ ...plain(d.fields), id: d.name.split('/').pop() });
const list = async p => ((await http(`${DB}/${p}?pageSize=300`)).documents ?? []).map(toDoc);
const put = (p, data) => http(`${DB}/${p}?${Object.keys(data).map(k => 'updateMask.fieldPaths=' + k).join('&')}`, 'PATCH', { fields: fields(data) });

const now = Date.now();
for (const n of await list('notifications')) {
  if (n.status !== 'queued' || n.at > now) continue;
  // Mark first: a crash must never send the same message twice.
  await put(`notifications/${n.id}`, { status: 'sending' });
  try {
    await http(FCM, 'POST', { message: { topic: 'all', notification: { title: n.title, body: n.body } } });
    await put(`notifications/${n.id}`, { status: 'sent' });
    console.log('sent', n.title);
  } catch (e) { await put(`notifications/${n.id}`, { status: 'failed' }); console.error(e.message); }
}

const banned = new Set((await list('bans')).map(b => b.id));
const events = await list('events');
for (const e of events) {
  if (e.end > now) continue;
  if (e.type !== 'double' && e.autoPay && !e.paid) {
    const rows = await http(`${DB}/events/${e.id}:runQuery`, 'POST', { structuredQuery: {
      from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: 100 } });
    const ranked = rows.filter(r => r.document).map(r => toDoc(r.document)).filter(s => !banned.has(s.id));
    for (const [i, s] of ranked.entries()) {
      const tier = e.tiers.find(t => i + 1 >= t.from && i + 1 <= t.to);
      if (tier) await put(`players/${s.id}/mail/event-${e.id}`, { title: `${e.title}: peringkat #${i + 1}`, coins: tier.coins, adFreeDays: tier.adFreeDays, booster: 0 });
    }
    await put(`events/${e.id}`, { paid: true });
    console.log('paid', e.title, ranked.length);
  }
  if (e.repeatHours > 0 && !e.rolled) {
    const length = e.repeatHours * 3_600_000;
    await put(`events/${e.id.split('-')[0]}-${now.toString(36)}`, {
      title: e.title, type: e.type || 'score', start: now, end: now + length, tiers: e.tiers, autoPay: !!e.autoPay, repeatHours: e.repeatHours, paid: false });
    await put(`events/${e.id}`, { rolled: true });
    console.log('next round of', e.title);
  }
}
