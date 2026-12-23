import { claimLogin, pendingLogin } from '../data/economy.js';
import { save, today } from '../data/save.js';
import { t } from '../i18n.js';
import { setConsent } from '../telemetry.js';
import { go, register } from '../ui/app.js';
import { announceAchievements, coinPill, h, icon, modal } from '../ui/dom.js';
import { svg, type IconName } from '../ui/icons.js';

const big = (cls: string, name: IconName, title: string, sub: string, onclick: () => void) =>
  h('button', { class: 'big ' + cls, onclick }, h('span', { class: 'big-icon' }, icon(name)),
    h('span', {}, h('b', { text: title }), h('small', { text: sub })));

const tile = (name: IconName, label: string, onclick: () => void) =>
  h('button', { class: 'tile', onclick }, h('span', {}, icon(name)), h('small', { text: label }));

function dailyBonus(): void {
  const bonus = pendingLogin();
  if (!bonus) return;
  modal(close => [
    h('div', { class: 'feature-icon' }, icon('gift')),
    h('h3', { text: t('loginTitle') }), h('p', { text: t('loginDay', { n: bonus.streak }) }),
    h('div', { class: 'reward', text: `+${bonus.coins}` }, icon('coin')),
    h('button', { class: 'btn primary', text: t('claim'), onclick: () => { close(); claimLogin(); announceAchievements(); } }),
  ], false);
}

register('home', root => {
  const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  root.append(
    h('header', { class: 'bar' }, h('div', { class: 'stars-pill' }, icon('star'), String(stars)), coinPill()),
    h('div', { class: 'logo' },
      h('div', { class: 'logo-blocks', html: '<i></i><i></i><i></i><i></i>' }),
      h('h1', { html: 'PRISMA<span>SLIDE</span>' })),
    h('nav', { class: 'menu' },
      big('adventure', 'map', t('adventure'), `${t('level', { n: save.unlocked })} · ${t('adventureSub')}`, () => go({ name: 'levels' })),
      big('classic', 'infinity', t('classic'), `${t('classicSub')} · ${save.highScore}`, () => go({ name: 'play', mode: 'classic' })),
      h('button', { class: 'big daily', onclick: () => {
        modal(close => [
          h('h3', { text: t('daily') }), h('p', { text: t('dailyIntro') }),
          h('button', { class: 'btn primary', text: t('play'), onclick: () => { close(); go({ name: 'play', mode: 'daily' }); } }),
        ]);
      } }, h('span', { class: 'big-icon' }, icon('calendar')), h('span', {}, h('b', { text: t('daily') }),
        h('small', { html: save.dailyDone === today() ? `${svg('check')} ${t('dailyDone')}` : `+30–80 ${svg('coin')}` }))),
      h('div', { class: 'tiles' },
        tile('cart', t('shop'), () => go({ name: 'shop' })),
        tile('user', t('profile'), () => go({ name: 'profile' })),
        tile('gear', t('settings'), () => go({ name: 'settings' }))),
    ),
  );

  if (save.telemetry === null) {
    modal(close => [
      h('h3', { text: t('consentTitle') }), h('p', { text: t('consentText') }),
      h('button', { class: 'btn primary', text: t('allow'), onclick: () => { setConsent(true); close(); dailyBonus(); } }),
      h('button', { class: 'btn', text: t('deny'), onclick: () => { setConsent(false); close(); dailyBonus(); } }),
      h('button', { class: 'link', text: t('privacy'), onclick: () => go({ name: 'privacy' }) }),
    ], false);
  } else dailyBonus();
});
