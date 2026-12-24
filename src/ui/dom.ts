import { buzz, sfx } from '../audio.js';
import { onCoins } from '../data/economy.js';
import { save } from '../data/save.js';
import { checkAchievements } from '../data/achievements.js';
import { t } from '../i18n.js';
import { svg, type IconName } from './icons.js';

export function icon(name: IconName): HTMLElement {
  return h('i', { class: 'i', html: svg(name) });
}

/** A coin icon followed by a number. */
export const coinAmount = (n: number): (Node | string)[] => [icon('coin'), String(n)];
/** For translated strings that mark the coin position with "$". */
export const coinText = (s: string): string => s.replace('$', svg('coin'));

type Props = { class?: string; html?: string; text?: string; onclick?: () => void; [attr: string]: unknown };

/** Tiny element builder. All html strings come from this codebase, never from user input. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = v as string;
    else if (k === 'html') el.innerHTML = v as string;
    else if (k === 'text') el.textContent = v as string;
    else if (k === 'onclick') el.addEventListener('click', () => { sfx('tap'); (v as () => void)(); });
    else el.setAttribute(k, String(v));
  }
  el.append(...kids.filter((x): x is Node | string => x !== null));
  return el;
}

export function toast(message: string): void {
  const el = h('div', { class: 'toast', text: message });
  document.getElementById('overlay')!.append(el);
  setTimeout(() => el.remove(), 2200);
}

export function modal(build: (close: () => void) => Node[], dismissable = true): () => void {
  const card = h('div', { class: 'card', role: 'dialog' });
  const back = h('div', { class: 'modal' }, card);
  const close = () => back.remove();
  if (dismissable) back.addEventListener('click', e => { if (e.target === back) close(); });
  card.append(...build(close));
  document.getElementById('overlay')!.append(back);
  return close;
}

export const closeModals = () => document.querySelectorAll('#overlay .modal').forEach(m => m.remove());

export function coinPill(): HTMLElement {
  return h('div', { class: 'coins' }, icon('coin'), h('b', { class: 'coin-value', text: String(save.coins) }));
}

/** "+XX" popup with coins flying into the counter. */
function celebrate(gain: number): void {
  const overlay = document.getElementById('overlay')!;
  const target = document.querySelector('.screen:last-child .coins')?.getBoundingClientRect();
  const pop = h('div', { class: 'gain', text: `+${gain}` }, icon('coin'));
  overlay.append(pop);
  setTimeout(() => pop.remove(), 1300);
  const tx = target ? target.left + 14 : window.innerWidth - 60, ty = target ? target.top + 14 : 30;
  for (let i = 0; i < 10; i++) {
    const c = icon('coin');
    c.classList.add('fly');
    overlay.append(c);
    const sx = window.innerWidth / 2 + (Math.random() - 0.5) * 120, sy = window.innerHeight / 2 + (Math.random() - 0.5) * 80;
    c.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 0 },
      { transform: `translate(${sx + (Math.random() - 0.5) * 80}px,${sy - 50}px) scale(1.2)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${tx}px,${ty}px) scale(.7)`, opacity: 1 },
    ], { duration: 700, delay: i * 45, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).onfinish = () => c.remove();
  }
  sfx('coin');
}

onCoins(n => {
  if (n > 0) celebrate(n);
  document.querySelectorAll<HTMLElement>('.coin-value').forEach(e => countTo(e, save.coins));
  document.querySelectorAll<HTMLElement>('.coins').forEach(e => bump(e));
});

export function announceAchievements(): void {
  const lang = save.settings.lang === 'id' ? 0 : 1;
  checkAchievements().forEach((a, i) => setTimeout(() => toast(t('unlocked', { n: a.name[lang]! })), i * 900));
}

export function bump(el: HTMLElement): void {
  el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
}

function countTo(el: HTMLElement, target: number): void {
  const from = Number(el.textContent) || 0, started = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - started) / 450);
    el.textContent = String(Math.round(from + (target - from) * k));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Purchase feedback: the item pops out of the button and flies into its counter. */
export function purchaseFx(from: HTMLElement, to: HTMLElement, name: IconName): void {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const overlay = document.getElementById('overlay')!;
  const orb = h('div', { class: 'orb' }, icon(name));
  overlay.append(orb);
  const sx = a.left + a.width / 2, sy = a.top + a.height / 2, ex = b.left + b.width / 2, ey = b.top + b.height / 2;
  const at = (x: number, y: number, s: number) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
  orb.animate([
    { transform: at(sx, sy, 0.4), opacity: 0 },
    { transform: at(sx, sy - 70, 1.5), opacity: 1, offset: 0.35 },
    { transform: at(sx, sy - 74, 1.4), opacity: 1, offset: 0.55 },
    { transform: at(ex, ey, 0.5), opacity: 1 },
  ], { duration: 750, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }).onfinish = () => {
    orb.remove();
    bump(to);
    const ring = h('div', { class: 'ring', style: `left:${ex}px;top:${ey}px` });
    overlay.append(ring);
    setTimeout(() => ring.remove(), 500);
  };
  sfx('buy'); buzz(20);
}

export function inputDialog(title: string, hint: string, fields: { label: string; type?: string; value?: string }[], action: string,
  cancel: string, run: (values: string[], close: () => void) => void | Promise<void>): void {
  modal(close => {
    const inputs = fields.map(f => h('input', { class: 'field', type: f.type ?? 'text', placeholder: f.label, 'aria-label': f.label, value: f.value ?? '', maxlength: '60' }));
    const ok = h('button', { class: 'btn primary', text: action, onclick: async () => {
      ok.disabled = true;
      try { await run(inputs.map(i => i.value.trim()), close); } finally { ok.disabled = false; }
    } });
    return [h('h3', { text: title }), ...(hint ? [h('p', { text: hint })] : []), ...inputs, ok, h('button', { class: 'btn', text: cancel, onclick: close })];
  });
}
