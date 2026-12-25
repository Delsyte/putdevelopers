/** Cosmetic block skins and break effects, bought with coins. */
import { spend } from './economy.js';
import { persist, save } from './save.js';

export interface Cosmetic { id: string; price: number; name: [string, string]; }
const item = (id: string, price: number, id_: string, en: string): Cosmetic => ({ id, price, name: [id_, en] });

export const SKINS: Cosmetic[] = [
  item('classic', 0, 'Klasik', 'Classic'), item('jelly', 400, 'Jeli', 'Jelly'), item('candy', 600, 'Permen', 'Candy'),
  item('wood', 800, 'Kayu', 'Wood'), item('brick', 800, 'Bata', 'Brick'), item('bubble', 1000, 'Gelembung', 'Bubble'),
  item('metal', 1200, 'Logam', 'Metal'), item('sakura', 1500, 'Sakura', 'Sakura'), item('slime', 1500, 'Lendir', 'Slime'),
  item('water', 2500, 'Air', 'Water'), item('neon', 2500, 'Neon', 'Neon'), item('crystal', 3000, 'Kristal', 'Crystal'),
  item('electric', 3500, 'Listrik', 'Electric'), item('fire', 4000, 'Api', 'Fire'), item('lava', 4500, 'Lava', 'Lava'),
  item('galaxy', 5000, 'Galaksi', 'Galaxy'), item('gold', 7000, 'Emas', 'Gold'), item('rainbow', 8000, 'Pelangi', 'Rainbow'),
];
export const EFFECTS: Cosmetic[] = [
  item('shards', 0, 'Pecahan', 'Shards'), item('confetti', 500, 'Konfeti', 'Confetti'), item('bubbles', 800, 'Gelembung', 'Bubbles'),
  item('stars', 1000, 'Bintang', 'Stars'), item('hearts', 1000, 'Hati', 'Hearts'), item('petals', 1500, 'Kelopak', 'Petals'),
  item('snow', 1500, 'Salju', 'Snow'), item('splash', 2500, 'Cipratan air', 'Splash'), item('flames', 3000, 'Kobaran api', 'Flames'),
  item('lightning', 3500, 'Petir', 'Lightning'), item('coins', 4000, 'Hujan koin', 'Coin rain'), item('fireworks', 5000, 'Kembang api', 'Fireworks'),
];

export type Kind = 'skin' | 'fx';
export const owns = (kind: Kind, c: Cosmetic): boolean => c.price === 0 || (kind === 'skin' ? save.skins : save.effects).includes(c.id);

export function equip(kind: Kind, c: Cosmetic): boolean {
  if (!owns(kind, c)) return false;
  save[kind] = c.id;
  persist();
  return true;
}
export function buyCosmetic(kind: Kind, c: Cosmetic): boolean {
  if (owns(kind, c) || !spend(c.price)) return false;
  (kind === 'skin' ? save.skins : save.effects).push(c.id);
  return equip(kind, c);
}
