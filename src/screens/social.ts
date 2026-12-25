/** Events with leaderboards, daily missions and the inbox. */
import { buzz, sfx } from '../audio.js';
import { claimMail, loadEvents, loadMail, redeem, running, scores, type GameEvent, type Mail, type Tier } from '../cloud/online.js';
import { cloudReady, currentSession } from '../cloud/rest.js';
import { claimLogin, pendingLogin } from '../data/economy.js';
import { claimMission, missionState, type MissionKey } from '../data/missions.js';
import { save } from '../data/save.js';
import { t } from '../i18n.js';
import { bottomNav, go, header, refresh, register } from '../ui/app.js';
import { coinAmount, h, icon, inputDialog, toast } from '../ui/dom.js';
import type { IconName } from '../ui/icons.js';
import { clockText } from './home.js';

const note = (text: string) => h('p', { class: 'note', text });
const prize = (p: { coins: number; adFreeDays: number; booster?: number }) => h('span', { class: 'prize' },
  ...(p.coins ? coinAmount(p.coins) : []),
  ...(p.adFreeDays ? [h('small', { text: t('adFree', { n: p.adFreeDays }) })] : []),
  ...(p.booster ? [h('small', { text: t('eachBooster', { n: p.booster }) })] : []));

const places = (x: Tier) => (x.from === x.to ? `#${x.from}` : `#${x.from}–${x.to}`);

async function fill(body: HTMLElement, load: () => Promise<Node[]>): Promise<void> {
  if (!cloudReady()) { body.replaceChildren(note(t('notReady'))); return; }
  body.replaceChildren(h('div', { class: 'spinner', 'aria-label': t('loading') }));
  try { body.replaceChildren(...await load()); }
  catch { body.replaceChildren(note(t('offline')), h('button', { class: 'btn', text: t('restart'), onclick: () => void fill(body, load) })); }
}

register('events', root => {
  const body = h('div', { class: 'scroll' });
  const timers: number[] = [];
  root.append(header(t('events')), body, bottomNav('events'));

  async function view(e: GameEvent): Promise<Node[]> {
    const double = e.type === 'double';
    const list = !double && e.start <= Date.now() ? await scores(e.id) : [];
    const me = currentSession()?.uid;
    const left = h('small');
    const tick = () => {
      const now = Date.now();
      left.textContent = now < e.start ? `${t('startsIn')} ${clockText(e.start - now)}` : now < e.end ? `${t('endsIn')} ${clockText(e.end - now)}` : t('ended');
    };
    tick(); timers.push(window.setInterval(tick, 1000));
    const mine = list.findIndex(x => x.id === me);
    if (double) return [h('div', { class: 'banner-card' }, icon('coin'), h('h3', { text: e.title }), left, h('p', { text: t('doubleRule') }),
      ...(running(e) ? [h('button', { class: 'btn gold', text: t('playEvent'), onclick: () => go({ name: 'levels' }) })] : []))];
    return [
      h('div', { class: 'banner-card' }, icon('trophy'), h('h3', { text: e.title }), left, h('p', { text: t('eventRule') }),
        ...(running(e) ? [h('button', { class: 'btn gold', text: t('playEvent'), onclick: () => go({ name: 'play', mode: 'classic' }) })] : [])),
      h('h3', { class: 'chapter', text: t('prizes') }),
      h('div', { class: 'panel' }, ...e.tiers.map(x => h('div', { class: 'line' }, h('b', { text: places(x) }), prize(x)))),
      h('h3', { class: 'chapter', text: mine >= 0 ? `${t('rank')} #${mine + 1}` : t('rank') }),
      ...(list.length
        ? [h('div', { class: 'panel' }, ...list.map((x, i) => h('div', { class: `line${x.id === me ? ' me' : ''}` },
          h('b', { class: `place p${i + 1}`, text: String(i + 1) }), h('span', { class: 'name', text: String(x.name ?? '?') }), h('b', { text: String(x.score) }))))]
        : [note(t('empty'))]),
    ];
  }

  void fill(body, async () => {
    const events = await loadEvents();
    // Every running event is listed; otherwise the next one, or the last one.
    let shown = events.filter(x => running(x));
    if (!shown.length) shown = [events.find(x => x.start > Date.now()) ?? events[events.length - 1]].filter(x => x !== undefined);
    return shown.length ? (await Promise.all(shown.map(view))).flat() : [note(t('noEvent'))];
  });
  return () => timers.forEach(clearInterval);
});

const MISSION_TEXT: Record<MissionKey, [string, IconName]> = { blocks: ['mBlocks', 'square'], levels: ['mLevels', 'star'], boost: ['mBoost', 'hammer'] };

register('missions', root => {
  const pending = pendingLogin();
  const streak = pending ? pending.streak : save.streak;
  const today = ((streak - 1) % 7) + 1;
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = i + 1, done = day < today || (day === today && !pending);
    return h('div', { class: `daybox${done ? ' done' : ''}${day === today && pending ? ' now' : ''}` },
      h('small', { text: t('day', { n: day }) }), icon(done ? 'check' : 'coin'), h('b', { text: String(Math.min(100, 50 + i * 10)) }));
  });

  root.append(header(t('missions')), h('div', { class: 'scroll' },
    h('h3', { class: 'chapter', text: t('streakTitle') }),
    h('div', { class: 'week' }, ...days),
    ...(pending ? [h('button', { class: 'btn primary', text: t('claim'), onclick: () => { claimLogin(); refresh(); } })] : []),
    h('h3', { class: 'chapter', text: t('missions') }),
    ...missionState().map(m => {
      const [label, ico] = MISSION_TEXT[m.key];
      return h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon(ico)),
        h('div', { class: 'row-text' }, h('b', { text: t(label) }),
          h('div', { class: 'meter' }, h('i', { style: `width:${(100 * m.value) / m.goal}%` })), h('small', { text: `${m.value} / ${m.goal}` })),
        m.claimed ? h('span', { class: 'prize' }, icon('check'))
          : h('button', { class: 'btn small primary', disabled: !m.ready, onclick: () => { claimMission(m.key); buzz(25); refresh(); } }, ...coinAmount(m.coins)));
    }),
    note(t('missionNote'))), bottomNav('missions'));
});

register('inbox', root => {
  const body = h('div', { class: 'scroll-part' });
  const load = async () => {
    const mail = await loadMail();
    if (!mail.length) return [note(t('noMail'))];
    return mail.map((m: Mail) => {
      const button = h('button', { class: 'btn small primary', text: t('claim'), onclick: async () => {
        button.disabled = true;
        try { await claimMail(m); sfx('buy'); void fill(body, load); }
        catch { button.disabled = false; toast(t('offline')); }
      } });
      return h('div', { class: 'row' }, h('span', { class: 'row-icon' }, icon('gift')),
        h('div', { class: 'row-text' }, h('b', { text: m.title }), prize(m)), button);
    });
  };
  const ask = () => inputDialog(t('redeem'), '', [{ label: t('redeem') }], t('claim'), t('cancel'), async ([code], close) => {
    try {
      const r = await redeem(code!);
      if (r === 'ok') { close(); sfx('buy'); toast(t('redeemed')); }
      else toast(t(r === 'used' ? 'usedRedeem' : 'badRedeem'));
    } catch { toast(t('offline')); }
  });
  root.append(header(t('inbox')), h('div', { class: 'scroll' }, body,
    ...(cloudReady() ? [h('button', { class: 'btn', text: t('redeem'), onclick: ask })] : [])));
  void fill(body, load);
});
