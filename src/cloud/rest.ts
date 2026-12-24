/** Minimal Firebase client over the public REST APIs: no SDK, no bundler. */
export interface CloudConfig { apiKey: string; projectId: string; authBase?: string; tokenBase?: string; dbBase?: string; }
export interface Session { uid: string; idToken: string; refreshToken: string; expires: number; email: string; }
export type Doc = Record<string, unknown> & { id: string };

const KEY = 'prisma-slide-session';
let config: CloudConfig | null = null;
let session: Session | null = null;
let signing: Promise<Session> | null = null;

export const cloudReady = () => !!config;
export const currentSession = () => session;

export async function initCloud(): Promise<void> {
  try {
    const res = await fetch('cloud.json', { cache: 'no-store' });
    if (!res.ok) return;
    const c = await res.json() as CloudConfig;
    if (!c.apiKey || !c.projectId) return;
    config = c;
    session = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
  } catch { /* offline features stay off */ }
}

function keep(s: Session | null): void {
  session = s;
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* ignore */ }
}

async function call(url: string, method: string, body?: unknown, token?: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 9000);
  try {
    const res = await fetch(url, {
      method, signal: abort.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data?.error?.message ?? `HTTP ${res.status}`), { status: res.status });
    return data;
  } finally { clearTimeout(timer); }
}

const auth = (path: string, body: unknown) =>
  call(`${config!.authBase ?? 'https://identitytoolkit.googleapis.com/v1'}/accounts:${path}?key=${config!.apiKey}`, 'POST', body);

const adopt = (d: any, email = ''): Session => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = { uid: d.localId, idToken: d.idToken, refreshToken: d.refreshToken, expires: Date.now() + (Number(d.expiresIn) - 120) * 1000, email: d.email ?? email };
  keep(s);
  return s;
};

/** Current session, refreshed when stale; creates a guest account the first time. */
export function ensureSession(): Promise<Session> {
  if (!config) return Promise.reject(new Error('cloud off'));
  if (session && Date.now() < session.expires) return Promise.resolve(session);
  signing ??= (async () => {
    if (session) {
      try {
        const d = await call(`${config!.tokenBase ?? 'https://securetoken.googleapis.com/v1'}/token?key=${config!.apiKey}`, 'POST',
          { grant_type: 'refresh_token', refresh_token: session.refreshToken });
        return adopt({ localId: d.user_id, idToken: d.id_token, refreshToken: d.refresh_token, expiresIn: d.expires_in }, session.email);
      } catch (e) {
        // Only forget the account when the server rejects it, never because we are offline.
        if ((e as { status?: number }).status !== 400) throw e;
        keep(null);
      }
    }
    return adopt(await auth('signUp', { returnSecureToken: true }));
  })().finally(() => { signing = null; });
  return signing;
}

/** Attach an email and password to the current guest account. */
export async function linkEmail(email: string, password: string): Promise<void> {
  const s = await ensureSession();
  adopt(await auth('update', { idToken: s.idToken, email, password, returnSecureToken: true }), email);
}
export async function signIn(email: string, password: string): Promise<void> {
  adopt(await auth('signInWithPassword', { email, password, returnSecureToken: true }), email);
}
export async function deleteAccount(): Promise<void> {
  const s = await ensureSession();
  await auth('delete', { idToken: s.idToken });
  keep(null);
}
export const signOut = () => keep(null);

// ----- Firestore -----
type Value = Record<string, unknown>;
const encode = (v: unknown): Value =>
  v === null ? { nullValue: null }
    : typeof v === 'boolean' ? { booleanValue: v }
    : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
    : typeof v === 'string' ? { stringValue: v }
    : Array.isArray(v) ? { arrayValue: { values: v.map(encode) } }
    : { mapValue: { fields: fields(v as object) } };
const fields = (o: object) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]));
const decode = (v: any): unknown => // eslint-disable-line @typescript-eslint/no-explicit-any
  'integerValue' in v ? Number(v.integerValue)
    : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(decode)
    : 'mapValue' in v ? plain(v.mapValue.fields)
    : 'nullValue' in v ? null : Object.values(v)[0];
const plain = (f: Record<string, unknown> = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));
const toDoc = (d: { name: string; fields?: Record<string, unknown> }): Doc => ({ ...plain(d.fields), id: d.name.split('/').pop()! });

const root = () => `${config!.dbBase ?? 'https://firestore.googleapis.com/v1'}/projects/${config!.projectId}/databases/(default)/documents`;

export async function getDoc(path: string): Promise<Doc | null> {
  const s = await ensureSession();
  try { return toDoc(await call(`${root()}/${path}`, 'GET', undefined, s.idToken)); }
  catch (e) { if ((e as { status?: number }).status === 404) return null; throw e; }
}
/** Creates or updates only the given fields. */
export async function setDoc(path: string, data: object): Promise<void> {
  const s = await ensureSession();
  const mask = Object.keys(data).map(k => 'updateMask.fieldPaths=' + k).join('&');
  await call(`${root()}/${path}?${mask}`, 'PATCH', { fields: fields(data) }, s.idToken);
}
export async function deleteDoc(path: string): Promise<void> {
  const s = await ensureSession();
  await call(`${root()}/${path}`, 'DELETE', undefined, s.idToken);
}
export async function listDocs(path: string): Promise<Doc[]> {
  const s = await ensureSession();
  const d = await call(`${root()}/${path}?pageSize=50`, 'GET', undefined, s.idToken);
  return (d.documents ?? []).map(toDoc);
}
/** The highest documents of a collection by one numeric field. */
export async function topDocs(parent: string, collection: string, field: string, limit: number): Promise<Doc[]> {
  const s = await ensureSession();
  const rows = await call(`${root()}${parent ? '/' + parent : ''}:runQuery`, 'POST', {
    structuredQuery: { from: [{ collectionId: collection }], orderBy: [{ field: { fieldPath: field }, direction: 'DESCENDING' }], limit },
  }, s.idToken);
  return rows.filter((r: { document?: unknown }) => r.document).map((r: { document: { name: string } }) => toDoc(r.document));
}
