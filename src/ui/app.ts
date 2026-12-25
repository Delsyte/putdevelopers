/** Screen router with cross-fade transitions. */
import { AdManager } from '../ads/AdManager.js';
import type { Mode } from '../game/session.js';
import { closeModals, coinPill, h, icon } from './dom.js';
import type { IconName } from './icons.js';
import { missionsReady } from '../data/missions.js';
import { t } from '../i18n.js';

export type Route =
  | { name: 'privacy' } | { name: 'home' } | { name: 'levels' } | { name: 'shop' } | { name: 'settings' } | { name: 'profile' }
  | { name: 'events' } | { name: 'missions' } | { name: 'inbox' } | { name: 'invite' } | { name: 'studio' }
  | { name: 'play'; mode: Mode; level?: number };

type Screen = (root: HTMLElement, route: Route) => void | (() => void);

const screens = new Map<Route['name'], Screen>();
let current: { el: HTMLElement; route: Route; cleanup?: () => void } | null = null;
/** Lets a screen intercept the back button. */
let backHandler: (() => void) | null = null;

export const register = (name: Route['name'], screen: Screen) => screens.set(name, screen);
export const onBack = (fn: () => void) => { backHandler = fn; };

/** `instant` swaps the content in place: no transition, scroll position kept. */
export function go(route: Route, instant = false): void {
  closeModals();
  backHandler = null;
  const previous = current;
  previous?.cleanup?.();
  const scrolled = instant ? previous?.el.querySelector('.scroll')?.scrollTop ?? 0 : 0;

  const el = h('section', { class: `screen screen-${route.name}${instant ? ' instant' : ''}` });
  if (instant) previous?.el.replaceWith(el);
  else {
    previous?.el.remove();
    document.getElementById('app')!.append(el);
  }
  if (!el.isConnected) document.getElementById('app')!.append(el);
  const cleanup = screens.get(route.name)!(el, route) ?? undefined;
  current = { el, route, cleanup };
  const scroll = el.querySelector('.scroll');
  if (scroll && instant) scroll.scrollTop = scrolled;
  if (instant) return;
  void AdManager.banner(route.name === 'home' || route.name === 'levels');
  if (route.name === 'home' && previous) void AdManager.returnedHome();
}

/** Redraw the current screen (after a language change or purchase). */
export const refresh = () => current && go(current.route, true);
export const currentRoute = () => current?.route.name;

const TABS: [Route['name'], IconName, string][] = [
  ['shop', 'cart', 'shop'], ['events', 'trophy', 'events'], ['home', 'home', 'navHome'], ['missions', 'calendar', 'missions'], ['settings', 'gear', 'settings'],
];
export function bottomNav(active: Route['name']): HTMLElement {
  return h('nav', { class: 'tabbar' }, ...TABS.map(([name, ico, label]) => h('button', {
    class: 'navbtn' + (name === active ? ' on' : ''), onclick: () => { if (name !== active) go({ name } as Route); },
  }, icon(ico), h('small', { text: t(label) }), name === 'missions' && missionsReady() ? h('em', { class: 'dot' }) : null)));
}

export function back(): boolean {
  if (backHandler) { backHandler(); return true; }
  if (document.querySelector('#overlay .modal')) { closeModals(); return true; }
  if (current && current.route.name !== 'home') { go({ name: 'home' }); return true; }
  return false;
}

export function header(title: string): HTMLElement {
  return h('header', { class: 'bar' },
    h('button', { class: 'icon', 'aria-label': 'Back', onclick: () => go({ name: 'home' }) }, icon('back')),
    h('h2', { text: title }), coinPill());
}
