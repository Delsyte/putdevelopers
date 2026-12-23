/**
 * Real-money purchases. Prepared but hidden: to launch, create both products in
 * Play Console, implement Billing with a Play Billing plugin, set enabled = true.
 */
import { persist, save, BOOSTERS } from './save.js';
import { addCoins } from './economy.js';

export const IAP = {
  enabled: false,
  products: { removeAds: 'remove_ads', starter: 'starter_pack' },
};

export interface Billing {
  /** Resolves true only after Google Play confirms and acknowledges the purchase. */
  buy(productId: string): Promise<boolean>;
  /** Product ids this account already owns. */
  owned(): Promise<string[]>;
}

/** Placeholder: never grants anything. */
export const billing: Billing = { async buy() { return false; }, async owned() { return []; } };

export function grant(productId: string): void {
  if (productId === IAP.products.removeAds) save.removeAds = true;
  if (productId === IAP.products.starter && !save.starterBought) {
    save.starterBought = true;
    for (const b of BOOSTERS) save.inventory[b] += 3;
    addCoins(1500);
  }
  persist();
}
