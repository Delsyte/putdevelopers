import { claimLogin, coinMultiplier, pendingLogin } from '../data/economy.js';
import { save, today } from '../data/save.js';
import { t } from '../i18n.js';
import { setConsent } from '../telemetry.js';
import { bottomNav, go, register } from '../ui/app.js';
import { finishInvite, live, loadEvents, loadMail, playerName, running, syncSave, VERSION } from '../cloud/online.js';
import { cloudReady } from '../cloud/rest.js';
import { askNotifications, scheduleReminders } from '../notify.js';
import { announceAchievements, coinPill, h, icon, modal } from '../ui/dom.js';
import { svg, type IconName } from '../ui/icons.js';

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

const card = (cls: string, name: IconName, title: string, sub: HTMLElement | string, onclick: () => void) =>
  h('button', { class: 'mode ' + cls, onclick }, h('span', { class: 'mode-art' }, icon(name)), h('b', { text: title }),
    typeof sub === 'string' ? h('small', { text: sub }) : sub);

const clockText = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400);
  const hh = String(Math.floor(s / 3600) % 24).padStart(2, '0'), mm = String(Math.floor(s / 60) % 60).padStart(2, '0');
  return `${d ? `${d} ${save.settings.lang === 'id' ? 'hari' : 'd'} ` : ''}${hh}:${mm}:${String(s % 60).padStart(2, '0')}`;
};
export { clockText };

function blocker(): boolean {
  const update = live.minVersion > VERSION;
  if (!live.maintenance && !update) return false;
  modal(() => [
    h('div', { class: 'feature-icon' }, icon('gear')),
    h('h3', { text: t(update ? 'updateTitle' : 'maintTitle') }), h('p', { text: t(update ? 'updateText' : 'maintText') }),
    ...(update ? [h('a', { class: 'btn primary', href: 'https://play.google.com/store/apps/details?id=com.putdev.prismaslide', target: '_blank', text: t('update') })] : []),
  ], false);
  return true;
}

register('home', root => {
  const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const badge = h('em', { class: 'dot hidden' });
  const eventBox = h('button', { class: 'event-strip hidden', onclick: () => go({ name: 'events' }) });
  const doubleBox = h('div', { class: 'notice' + (coinMultiplier() > 1 ? '' : ' hidden'), text: t('doubled') });
  let timer = 0, alive = true;

  root.append(
    h('header', { class: 'bar' },
      h('button', { class: 'player', onclick: () => go({ name: 'profile' }) }, h('span', { class: 'avatar' }, icon('user')),
        h('span', {}, h('b', { text: playerName() }), h('small', {}, icon('star'), ' ' + stars))),
      h('span', { class: 'bar-right' }, coinPill(),
        h('button', { class: 'icon', 'aria-label': t('inbox'), onclick: () => go({ name: 'inbox' }) }, icon('mail'), badge))),
    h('div', { class: 'logo' },
      h('div', { class: 'logo-blocks', html: '<i></i><i></i><i></i><i></i>' }),
      h('h1', { html: 'PRISMA<span>SLIDE</span>' })),
    h('div', { class: 'menu' },
      ...(live.announcement ? [h('div', { class: 'notice', text: live.announcement })] : []),
      ...(live.adImage.startsWith('https://') ? [h('a', { class: 'house', href: live.adLink.startsWith('https://') ? live.adLink : '#', target: '_blank' }, h('img', { src: live.adImage, alt: '' }))] : []),
      eventBox,
      doubleBox,
      h('button', { class: 'hero', onclick: () => go({ name: 'levels' }) },
        h('span', {}, h('small', { text: t('adventure') }), h('b', { text: t('level', { n: save.unlocked }) })),
        h('span', { class: 'hero-play' }, icon('play'))),
      h('div', { class: 'modes' },
        card('classic', 'infinity', t('classic'), `${t('highScore')}: ${save.highScore}`, () => go({ name: 'play', mode: 'classic' })),
        card('daily', 'calendar', t('daily'), h('small', { html: save.dailyDone === today() ? `${svg('check')} ${t('dailyDone')}` : `+30–80 ${svg('coin')}` }), () => {
          modal(close => [
            h('h3', { text: t('daily') }), h('p', { text: t('dailyIntro') }),
            h('button', { class: 'btn primary', text: t('play'), onclick: () => { close(); go({ name: 'play', mode: 'daily' }); } }),
            h('button', { class: 'btn', text: t('cancel'), onclick: close }),
          ]);
        }))),
    bottomNav('home'),
  );

  if (cloudReady()) {
    void loadEvents().then(events => {
      if (!alive) return;
      doubleBox.classList.toggle('hidden', coinMultiplier() === 1);
      const e = events.find(x => running(x) && x.type !== 'double') ?? events.find(x => running(x));
      void scheduleReminders(e?.end ?? 0);
      if (!e) return;
      const left = h('small');
      const tick = () => (left.textContent = `${t('endsIn')} ${clockText(e.end - Date.now())}`);
      tick(); timer = window.setInterval(tick, 1000);
      eventBox.append(icon('trophy'), h('span', {}, h('b', { text: e.title }), left), icon('play'));
      eventBox.classList.remove('hidden');
    }).catch(() => {});
    void loadMail().then(m => badge.classList.toggle('hidden', !m.length)).catch(() => {});
    void syncSave();
    void finishInvite();
  } else void scheduleReminders();

  const greet = () => { if (!blocker()) dailyBonus(); };
  if (save.telemetry === null) {
    modal(close => [
      h('h3', { text: t('consentTitle') }), h('p', { text: t('consentText') }),
      h('button', { class: 'btn primary', text: t('allow'), onclick: () => { setConsent(true); close(); greet(); void askNotifications(); } }),
      h('button', { class: 'btn', text: t('deny'), onclick: () => { setConsent(false); close(); greet(); void askNotifications(); } }),
      h('button', { class: 'link', text: t('privacy'), onclick: () => go({ name: 'privacy' }) }),
    ], false);
  } else greet();

  return () => { alive = false; clearInterval(timer); };
});
