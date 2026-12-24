/** Shop, Settings, Profile and the in-app privacy policy. */
import { AdManager } from '../ads/AdManager.js';
import { sfx, syncMusic } from '../audio.js';
import { playerName, signInAndRestore, syncSave } from '../cloud/online.js';
import { cloudReady, currentSession, deleteAccount, deleteDoc, ensureSession, linkEmail, signOut } from '../cloud/rest.js';
import { askNotifications, scheduleReminders } from '../notify.js';
import { APP, ECONOMY } from '../config.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { addCoins, buyBooster, countRewarded, rewardedLeft } from '../data/economy.js';
import { billing, grant, IAP } from '../data/iap.js';
import { BOOSTERS, exportSave, importSave, persist, resetSave, save, type Booster } from '../data/save.js';
import { t } from '../i18n.js';
import { policy } from '../privacy.js';
import { crashLog, setConsent } from '../telemetry.js';
import { bottomNav, go, header, refresh, register } from '../ui/app.js';
import { coinAmount, h, icon, inputDialog, modal, purchaseFx, toast } from '../ui/dom.js';
import type { IconName } from '../ui/icons.js';
import { BOOSTER_ICON } from './play.js';

let tab: 'boosters' | 'special' = 'boosters';

async function watch(reward: () => void): Promise<void> {
  if (!rewardedLeft()) return;
  if (await AdManager.rewarded()) { countRewarded(); reward(); refresh(); }
  else toast(t('adFail'));
}

const row = (name: IconName | null, label: string, desc: string, ...actions: HTMLElement[]) =>
  h('div', { class: 'row' }, h('span', { class: 'row-icon' }, name ? icon(name) : ''),
    h('div', { class: 'row-text' }, h('b', { text: label }), h('small', { text: desc })),
    h('div', { class: 'row-actions' }, ...actions));

const adButton = (disabled: boolean, onclick: () => void) => h('button', { class: 'btn small ad', disabled, onclick }, icon('play'), t('freeAd'));

function buyButton(b: Booster): HTMLElement {
  const button = h('button', { class: 'btn small primary', onclick: () => {
    if (!buyBooster(b)) { toast(t('noCoins')); sfx('deny'); return; }
    const line = button.closest('.row') as HTMLElement;
    line.querySelector('.row-text b')!.textContent = `${t(b)} ×${save.inventory[b]}`;
    purchaseFx(button, line.querySelector('.row-icon') as HTMLElement, BOOSTER_ICON[b]);
  } }, ...coinAmount(ECONOMY.prices[b]));
  return button;
}

async function purchase(id: string): Promise<void> {
  if (await billing.buy(id)) { grant(id); if (save.removeAds) void AdManager.banner(false); refresh(); }
}

register('shop', root => {
  const left = rewardedLeft();
  const body = h('div', { class: 'scroll' });
  if (tab === 'boosters') {
    for (const b of BOOSTERS) {
      body.append(row(BOOSTER_ICON[b], `${t(b)} ×${save.inventory[b]}`, t(b + 'Desc'),
        buyButton(b),
        adButton(!left, () => void watch(() => { save.inventory[b]++; persist(); }))));
    }
    body.append(h('p', { class: 'note', text: t('leftToday', { n: left }) }));
  } else {
    body.append(row('coin', t('freeCoins'), `${ECONOMY.rewardedCoins[0]}–${ECONOMY.rewardedCoins[1]} · ${t('leftToday', { n: left })}`,
      adButton(!left, () => void watch(() => {
        const [lo, hi] = ECONOMY.rewardedCoins;
        addCoins(lo + Math.floor(Math.random() * (hi - lo + 1)));
      }))));
    if (IAP.enabled) {
      const paid = (owned: boolean, id: string) => owned ? h('span', {}, icon('check')) : h('button', { class: 'btn small primary', text: t('buy'), onclick: () => void purchase(id) });
      body.append(
        row('ban', t('removeAds'), t('removeAdsDesc'), paid(save.removeAds, IAP.products.removeAds)),
        row('gift', t('starter'), t('starterDesc'), paid(save.starterBought, IAP.products.starter)),
        h('button', { class: 'btn', text: t('restorePurchases'), onclick: async () => { (await billing.owned()).forEach(grant); refresh(); } }));
    }
  }
  const tabButton = (id: typeof tab) => h('button', { class: 'tab' + (tab === id ? ' on' : ''), text: t(id), onclick: () => { tab = id; refresh(); } });
  root.append(header(t('shop')), h('div', { class: 'tabs' }, tabButton('boosters'), tabButton('special')), body, bottomNav('shop'));
});

function textDialog(title: string, hint: string, value: string, action: string, run: (text: string, close: () => void) => void): void {
  modal(close => {
    const box = h('textarea', { rows: '5', 'aria-label': title });
    box.value = value;
    return [h('h3', { text: title }), h('p', { text: hint }), box,
      h('button', { class: 'btn primary', text: action, onclick: () => run(box.value, close) }),
      h('button', { class: 'btn', text: t('cancel'), onclick: close })];
  });
}

const copy = (text: string, close: () => void) => {
  void navigator.clipboard?.writeText(text).then(() => { toast(t('copied')); close(); }).catch(() => {});
};

function account(): HTMLElement[] {
  if (!cloudReady()) return [];
  const email = currentSession()?.email;
  const item = (label: string, onclick: () => void, value = '') => h('button', { class: 'setting', onclick }, h('span', { text: label }), h('b', { text: value }));
  const fail = (e: unknown) => toast(t(/EMAIL_EXISTS/.test(String(e)) ? 'emailUsed' : /INVALID|PASSWORD|EMAIL/.test(String(e)) ? 'badLogin' : 'offline'));
  const form = (title: string, hint: string, run: (email: string, password: string) => Promise<void>) =>
    inputDialog(title, hint, [{ label: 'Email', type: 'email' }, { label: t('password'), type: 'password' }], title, t('cancel'), async ([e, p], close) => {
      try { await run(e!, p!); close(); toast(t('success')); refresh(); } catch (err) { fail(err); }
    });
  return [
    h('h3', { class: 'chapter', text: t('account') }),
    item(t('nickname'), () => inputDialog(t('nickname'), '', [{ label: t('nickname'), value: save.playerName }], t('save'), t('cancel'), ([name], close) => {
      save.playerName = name!.slice(0, 16); persist(); void syncSave(true); close(); refresh();
    }), playerName()),
    ...(email
      ? [item(t('logout'), () => { signOut(); refresh(); }, email)]
      : [item(t('register'), () => form(t('register'), t('registerHint'), async (e, p) => { await linkEmail(e, p); await syncSave(true); })),
         item(t('login'), () => form(t('login'), t('loginHint'), signInAndRestore))]),
    item(t('deleteAccount'), () => modal(close => [
      h('p', { text: t('deleteAsk') }),
      h('button', { class: 'btn danger', text: t('deleteAccount'), onclick: async () => {
        try { const { uid } = await ensureSession(); await deleteDoc(`players/${uid}`); await deleteAccount(); close(); toast(t('success')); refresh(); }
        catch { toast(t('offline')); }
      } }),
      h('button', { class: 'btn', text: t('cancel'), onclick: close }),
    ])),
  ];
}

register('settings', root => {
  const item = (label: string, onclick: () => void, value = '') => h('button', { class: 'setting', onclick }, h('span', { text: label }), h('b', { text: value }));
  /** Flips the knob in place so the screen does not redraw. */
  const switchRow = (label: string, on: boolean, flip: () => boolean) => {
    const knob = h('i', { class: 'switch' + (on ? ' on' : '') });
    const button = h('button', { class: 'setting', role: 'switch', 'aria-checked': String(on), onclick: () => {
      const next = flip();
      knob.classList.toggle('on', next);
      button.setAttribute('aria-checked', String(next));
    } }, h('span', { text: label }), knob);
    return button;
  };
  const toggle = (label: string, key: 'music' | 'sfx' | 'haptic' | 'notify') =>
    switchRow(label, save.settings[key], () => {
      const on = (save.settings[key] = !save.settings[key]);
      persist(); syncMusic();
      if (key === 'notify') void (on ? askNotifications() : scheduleReminders());
      return on;
    });

  root.append(header(t('settings')), h('div', { class: 'scroll' },
    h('h3', { class: 'chapter', text: t('audio') }),
    toggle(t('music'), 'music'), toggle(t('sfx'), 'sfx'), toggle(t('haptic'), 'haptic'), toggle(t('notify'), 'notify'),
    ...account(),
    h('h3', { class: 'chapter', text: t('general') }),
    item(t('profile'), () => go({ name: 'profile' })),
    item(t('language'), () => { save.settings.lang = save.settings.lang === 'id' ? 'en' : 'id'; persist(); refresh(); }, save.settings.lang === 'id' ? 'Indonesia' : 'English'),
    switchRow(t('telemetry'), save.telemetry === true, () => { setConsent(save.telemetry !== true); return save.telemetry === true; }),
    item(t('backup'), () => textDialog(t('backup'), t('backupHint'), exportSave(), t('copy'), copy)),
    item(t('restore'), () => textDialog(t('restore'), t('restoreHint'), '', t('restore'), (code, close) => {
      if (!importSave(code)) { toast(t('badCode')); return; }
      close(); toast(t('restored')); refresh();
    })),
    item(t('diagnostics'), () => {
      const log = crashLog();
      if (log) textDialog(t('diagnostics'), APP.contactEmail, log, t('copy'), copy);
      else toast(t('noErrors'));
    }),
    item(t('privacy'), () => go({ name: 'privacy' })),
    h('button', { class: 'btn danger', text: t('reset'), onclick: () => {
      modal(close => [
        h('p', { text: t('resetAsk') }),
        h('button', { class: 'btn danger', text: t('reset'), onclick: () => { resetSave(); close(); refresh(); } }),
        h('button', { class: 'btn', text: t('cancel'), onclick: close }),
      ]);
    } })), bottomNav('settings'));
});

register('privacy', root => {
  root.append(header(t('privacy')), h('div', { class: 'scroll prose', html: policy(save.settings.lang) }));
});

register('profile', root => {
  const lang = save.settings.lang === 'id' ? 0 : 1;
  const stars = Object.values(save.stars);
  const stats: [string, string | number][] = [
    ['cleared', stars.filter(s => s > 0).length], ['starsTotal', stars.reduce((a, b) => a + b, 0)],
    ['highScore', save.highScore], ['bestCombo', 'x' + save.bestCombo], ['mostBlocks', save.mostBlocks],
    ['totalBlocks', save.totalBlocks], ['streak', save.streak], ['earned', save.coinsEarned],
  ];
  root.append(header(t('profile')), h('div', { class: 'scroll' },
    h('h3', { class: 'chapter', text: t('stats') }),
    h('div', { class: 'stats' }, ...stats.map(([k, v]) => h('div', {}, h('b', { text: String(v) }), h('small', { text: t(k) })))),
    h('h3', { class: 'chapter', text: t('leaderboard') }),
    ...(save.leaderboard.length
      ? save.leaderboard.map((e, i) => row(null, `#${i + 1}  ${e.score}`, `${t('board', { n: e.boards })} · ${e.date}`))
      : [h('p', { class: 'note', text: t('empty') })]),
    h('h3', { class: 'chapter', text: t('achievements') }),
    ...ACHIEVEMENTS.map(a => {
      const done = save.achievements.includes(a.id);
      return row(done ? 'trophy' : 'lock', a.name[lang]!, `${Math.min(a.value(), a.goal)} / ${a.goal}`,
        h('span', { class: 'prize' }, ...(done ? [icon('check')] : coinAmount(a.coins))));
    })));
});
