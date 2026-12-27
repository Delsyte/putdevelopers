export interface AdProvider {
  /** Why the last ad did not show, when the network says. */
  readonly lastError?: string;
  report?(): string;
  init(): Promise<void>;
  showBanner(): Promise<void>;
  hideBanner(): Promise<void>;
  showInterstitial(): Promise<void>;
  /** Resolves true only if the player earned the reward. */
  showRewarded(): Promise<boolean>;
}

export function setBannerSpace(px: number): void {
  document.documentElement.style.setProperty('--banner', px + 'px');
}
