/**
 * Analytics and crash reports. Nothing is recorded without consent. On Android,
 * Firebase is used when the build includes it (see README); crash details are
 * also kept on the device so players can copy them to you.
 */
import { persist, save } from './data/save.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const plugin = (name: string): any => (globalThis as any).Capacitor?.Plugins?.[name];
const KEY = 'prisma-slide-crashes';
const quiet = (p: unknown) => void Promise.resolve(p).catch(() => {});

export function setConsent(on: boolean): void {
  save.telemetry = on;
  persist();
  applyConsent();
}

function applyConsent(): void {
  const enabled = save.telemetry === true;
  quiet(plugin('FirebaseAnalytics')?.setEnabled({ enabled }));
  quiet(plugin('FirebaseCrashlytics')?.setEnabled({ enabled }));
  if (!enabled) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
}

export function track(name: string, params: Record<string, string | number> = {}): void {
  if (save.telemetry !== true) return;
  quiet(plugin('FirebaseAnalytics')?.logEvent({ name, params }));
}

export function crashLog(): string {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
}

function report(message: string): void {
  if (save.telemetry !== true) return;
  quiet(plugin('FirebaseCrashlytics')?.recordException({ message }));
  try {
    const lines = crashLog().split('\n').filter(Boolean).slice(-9);
    lines.push(`${new Date().toISOString()} ${message.replace(/\s+/g, ' ').slice(0, 300)}`);
    localStorage.setItem(KEY, lines.join('\n'));
  } catch { /* storage unavailable */ }
}

export function startTelemetry(): void {
  addEventListener('error', e => report(`${e.message} @${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', e => report('Unhandled: ' + String((e as PromiseRejectionEvent).reason)));
  applyConsent();
}
