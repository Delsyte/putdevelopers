import { ADS } from '../config.js';
import { setMuted } from '../audio.js';
import { noAds } from '../data/save.js';
import { admobPlugin, AdMobAds } from './admob.js';
import { startioPlugin, StartioAds } from './startio.js';
import type { AdProvider } from './types.js';
import { NoAds, WebMockAds } from './web.js';

/** The only ad API the game uses. Ad failures never block gameplay. */
class Manager {
  private provider: AdProvider = new NoAds();
  private clears = 0;
  private nextAfter: number = ADS.interstitialEvery[0]!;
  private lastShown = 0;
  private busy = false;
  private wantBanner = false;

  async init(): Promise<void> {
    const admob = admobPlugin(), startio = startioPlugin();
    this.provider = ADS.network === 'startio' && startio ? new StartioAds(startio)
      : admob ? new AdMobAds(admob) : ADS.webMockAds ? new WebMockAds() : new NoAds();
    await this.safe(() => this.provider.init(), undefined);
    await this.banner(this.wantBanner);
  }

  get lastError(): string { return this.provider.lastError ?? ''; }

  /** Everything support needs to tell why ads are missing. */
  status(): string {
    return [
      `Jaringan: ${ADS.network}${ADS.network === 'startio' ? ` (App ID ${ADS.startioAppId})` : ''}`,
      `Mode uji: ${ADS.testMode ? 'NYALA' : 'mati'}`,
      `Iklan hadiah: ${ADS.enabled.rewarded ? 'aktif' : 'dimatikan'}, layar penuh: ${ADS.enabled.interstitial ? 'aktif' : 'dimatikan'}`,
      `Bebas iklan: ${noAds() ? 'ya (iklan layar penuh tidak muncul)' : 'tidak'}`,
      '',
      this.provider.report?.() || 'Belum ada percobaan iklan. Tonton iklan hadiah dulu di Toko > Spesial.',
    ].join('\n');
  }

  async banner(visible: boolean): Promise<void> {
    this.wantBanner = visible;
    await this.safe(() => (visible && !noAds() && ADS.enabled.banner ? this.provider.showBanner() : this.provider.hideBanner()), undefined);
  }

  countClear(): void { this.clears++; }

  /** Call between screens or boards: shows an interstitial every 3-4 clears. */
  async between(): Promise<void> {
    if (this.clears >= this.nextAfter) await this.interstitial();
  }

  async returnedHome(): Promise<void> {
    if (this.clears > 0 && Date.now() - this.lastShown > ADS.interstitialMinGapMs) await this.interstitial();
  }

  async rewarded(): Promise<boolean> {
    if (!ADS.enabled.rewarded) return false;
    return this.fullscreen(() => this.provider.showRewarded(), false);
  }

  private async interstitial(): Promise<void> {
    if (noAds() || !ADS.enabled.interstitial) return;
    const [min = 3, max = 4] = ADS.interstitialEvery;
    this.clears = 0;
    this.nextAfter = min + Math.floor(Math.random() * (max - min + 1));
    this.lastShown = Date.now();
    await this.fullscreen(() => this.provider.showInterstitial(), undefined);
  }

  private async fullscreen<T>(run: () => Promise<T>, fallback: T): Promise<T> {
    if (this.busy) return fallback;
    this.busy = true;
    setMuted(true);
    try { return await this.safe(run, fallback); }
    finally { this.busy = false; setMuted(false); }
  }

  private async safe<T>(run: () => Promise<T>, fallback: T): Promise<T> {
    try { return await run(); }
    catch (e) { console.warn('[ads]', e); return fallback; }
  }
}

export const AdManager = new Manager();
