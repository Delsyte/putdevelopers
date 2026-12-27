/** Android build with Start.io: talks to our own small native plugin (android-src/StartioPlugin.java). */
import { ADS } from '../config.js';
import { save } from '../data/save.js';
import type { AdProvider } from './types.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Plugin = any;

export function startioPlugin(): Plugin | undefined {
  const cap = (window as Plugin).Capacitor;
  return cap?.isNativePlatform?.() ? cap.Plugins?.Startio : undefined;
}

export class StartioAds implements AdProvider {
  /** The last few answers from the SDK, newest first. */
  private history: string[] = [];
  lastError = '';
  constructor(private readonly startio: Plugin) {}

  async init() {
    await this.startio.configure({ test: ADS.testMode, consent: save.telemetry === true });
  }

  // No banner with Start.io: it would cover the game.
  async showBanner() {}
  async hideBanner() {}

  async showInterstitial() {
    this.note('Layar penuh', await this.startio.showInterstitial());
  }

  async showRewarded() {
    const result = await this.startio.showRewarded();
    this.note('Hadiah', result);
    return result?.rewarded === true;
  }

  private note(kind: string, result: { error?: string } | undefined): void {
    this.lastError = result?.error ?? '';
    this.history = [`${new Date().toLocaleTimeString('id-ID')} ${kind}: ${this.lastError || 'tampil'}`, ...this.history].slice(0, 8);
  }

  report(): string {
    return this.history.join('\n');
  }
}
