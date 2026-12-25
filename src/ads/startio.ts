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
  constructor(private readonly startio: Plugin) {}

  async init() {
    await this.startio.configure({ test: ADS.testMode, consent: save.telemetry === true });
  }

  // No banner with Start.io: it would cover the game.
  async showBanner() {}
  async hideBanner() {}

  async showInterstitial() {
    await this.startio.showInterstitial();
  }

  async showRewarded() {
    return (await this.startio.showRewarded())?.rewarded === true;
  }
}
