/** Every ID and tunable number lives here. The admin panel can override most of them. */
const TEST_UNITS = {
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};
/** Your own AdMob ad units. An empty one falls back to Google's demo unit. */
const OWN_UNITS = {
  banner: '',
  interstitial: 'ca-app-pub-9524115008268056/7379097722',
  rewarded: '',
};
type Slot = keyof typeof TEST_UNITS;
const unit = (slot: Slot) => (!ADS.testMode && ADS.own[slot]) || TEST_UNITS[slot];

export const ADS = {
  /** true = demo ads (safe to click). */
  testMode: false,
  appId: 'ca-app-pub-9524115008268056~4579554898',
  /** Which network the Android app uses; the admin panel can switch it. */
  network: 'startio' as 'startio' | 'admob',
  startioAppId: '211581338',
  own: { ...OWN_UNITS },
  enabled: { banner: true, interstitial: true, rewarded: true },
  get units() { return { banner: unit('banner'), interstitial: unit('interstitial'), rewarded: unit('rewarded') }; },
  /** Browser build only: show placeholder ads. Set false before publishing the web version. */
  webMockAds: true,
  interstitialEvery: [3, 4],
  interstitialMinGapMs: 90_000,
};

/** A chest opens for every `stars` stars collected. */
export const CHEST = { stars: 15, coins: 250 };

export const ECONOMY = {
  startCoins: 400,
  prices: { freeze: 90, hammer: 100, vacuum: 150, magnet: 120, hint: 50, revive: 200, skip: 300, undo: 30 },
  /** Extra coins the first time every 10th level is cleared. */
  milestone: 100,
  rewardedPerDay: 8,
  rewardedCoins: [50, 100],
};

/** Shown in the privacy policy. */
export const APP = { developer: 'PutDev', contactEmail: 'putdevelopers@gmail.com', shareUrl: 'https://delsyte.github.io/putdevelopers/' };

export const RULES = {
  freezeSeconds: 15,
  freezeMoves: 5,
  classicStartMoves: 30,
  reviveSeconds: 30,
  reviveMoves: 10,
  maxRevives: 2,
};
