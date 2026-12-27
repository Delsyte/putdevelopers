import { AdManager } from '../ads/AdManager.js';
import { buzz, sfx } from '../audio.js';
import { CHEST, ECONOMY, RULES } from '../config.js';
import type { Block, Feature } from '../core/types.js';
import { addCoins, boosted, buyBooster, coinMultiplier, dailyReward, highScoreReward, levelReward, milestoneReward, spend } from '../data/economy.js';
import { BOOSTERS, persist, save, today, type Booster } from '../data/save.js';
import { Session, type Exit } from '../game/session.js';
import { BoardView } from '../game/view.js';
import { t } from '../i18n.js';
import { finishInvite, submitScore, syncSave } from '../cloud/online.js';
import { share } from '../share.js';
import { mountScenery } from '../game/scenery.js';
import { THEME_LEVELS, themeFor } from '../game/themes.js';
import { progress } from '../data/missions.js';
import { go, onBack, register, type Route } from '../ui/app.js';
import { svg } from '../ui/icons.js';
import { announceAchievements, coinAmount, coinPill, coinText, h, icon, modal, toast } from '../ui/dom.js';
import type { IconName } from '../ui/icons.js';
import { track } from '../telemetry.js';

export const BOOSTER_ICON: Record<Booster, IconName> = { freeze: 'snow', hammer: 'hammer', vacuum: 'vortex', magnet: 'magnet' };

const FEATURE_ICON: Record<Feature, IconName> = { walls: 'wall', arrows: 'arrowsH', ice: 'snow', lock: 'lock', layer: 'layers', shutter: 'shutter', link: 'link', bomb: 'bomb' };

const totalStars = (): number => Object.values(save.stars).reduce((a, b) => a + b, 0);

/** One chest for every CHEST.stars stars collected; at most one opens per win. */
function openStarChest(): Booster | undefined {
  if (totalStars() < (save.chests + 1) * CHEST.stars) return undefined;
  const prize = BOOSTERS[save.chests % BOOSTERS.length]!;
  save.chests++;
  save.inventory[prize]++;
  addCoins(CHEST.coins);
  persist();
  return prize;
}

register('play', (root, route) => {
  const { mode, level = 1 } = route as Extract<Route, { name: 'play' }>;
  const session = new Session(mode, level);
  let finished = false;
  let pendingBoard = false;
  let alive = true;
  const timeouts: number[] = [];
  const later = (ms: number, fn: () => void) => timeouts.push(window.setTimeout(() => { if (alive) fn(); }, ms));

  const title = h('h2'), caption = h('small', { class: 'caption' }), clock = h('div', { class: 'clock' }), sub = h('div', { class: 'sub' });
  const fill = h('b'), left = h('div', { class: 'left' });
  const meter = h('div', { class: 'meter' }, fill, h('i', { style: 'left:25%' }), h('i', { style: 'left:50%' }));
  const banner = h('div', { class: 'prompt hidden' });
  const canvas = h('canvas', { class: 'board' });
  const tools = h('div', { class: 'tools' });
  root.append(
    h('header', { class: 'bar' }, h('button', { class: 'icon', 'aria-label': 'Pause', onclick: () => pause() }, icon('pause')), h('div', { class: 'heading' }, title, caption), coinPill()),
    h('div', { class: 'hud' }, clock, h('div', { class: 'middle' }, sub, meter), left), banner, h('div', { class: 'stage' }, canvas), tools);

  const view = new BoardView(canvas, session, {
    exit: (e: Exit) => {
      progress('blocks');
      if (e.combo >= 3 && mode !== 'classic') {
        const bonus = Math.min(20, e.combo * 2);
        addCoins(bonus);
        flash(`${t('combo', { n: e.combo })}  +${bonus}`);
      } else if (e.combo > 1) flash(t('combo', { n: e.combo }));
      if (e.thawed.length || e.unlocked.length) later(250, () => sfx('unlock'));
      if (session.cleared) pendingBoard = true;
    },
    moveEnd: exited => {
      const boom = session.endMove(exited);
      if (session.cleared) later(550, clearedBoard);
      else if (boom) { session.over = true; sfx('boom'); buzz([80, 40, 120]); later(500, () => fail('bomb')); }
      else if (mode === 'classic' && session.movesLeft === 0) { session.over = true; later(500, () => fail('moves')); }
    },
    blocked: reason => toast(t('b_' + reason)),
    target: block => useOn(block),
    timeUp: () => later(100, () => fail('time')),
    frame: updateHud,
  });
  // Adventure levels wear a theme that changes every 20 levels.
  let stopScenery: (() => void) | undefined;
  if (mode === 'adventure') {
    const theme = themeFor(level);
    view.tone = theme.board;
    caption.textContent = theme.name[save.settings.lang === 'id' ? 0 : 1];
    const scene = h('canvas', { class: 'scenery', 'aria-hidden': 'true' });
    root.prepend(scene);
    stopScenery = mountScenery(scene, theme);
    if ((level - 1) % THEME_LEVELS === 0) later(400, () => flash(theme.name[save.settings.lang === 'id' ? 0 : 1]));
  }
  view.tutorial = mode === 'adventure' && level <= 5 && !save.tutorialSeen.includes(level);

  /** Writes to the page only when something visible changes; layout work every frame causes stutter. */
  let shownHud = '';
  function updateHud(): void {
    const seconds = Math.ceil(session.timeLeft);
    const ratio = session.timed ? session.timeLeft / session.timeLimit : 0;
    const state = [seconds, Math.round(ratio * 200), session.stars, session.score, session.movesLeft, session.freeMoves,
      session.frozen > 0, session.started, session.state.blocks.length, session.boards].join();
    if (state === shownHud) return;
    shownHud = state;
    title.textContent = mode === 'adventure' ? t('level', { n: level }) : mode === 'daily' ? t('daily') : t('board', { n: session.boards });
    left.replaceChildren(h('b', { text: String(session.state.blocks.length) }), h('small', { text: t('blocksLeft') }));
    clock.classList.toggle('frozen', session.frozen > 0);
    delete clock.dataset.label;
    meter.classList.toggle('hidden', !session.timed);
    if (session.timed) {
      clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      clock.classList.toggle('urgent', seconds <= 10 && session.started && session.frozen === 0);
      fill.style.transform = `scaleX(${ratio})`;
      meter.dataset.stars = String(session.stars);
      if (sub.dataset.v !== 's' + session.stars) {
        sub.dataset.v = 's' + session.stars;
        sub.innerHTML = [1, 2, 3].map(i => `<span class="${i <= session.stars ? 'on' : ''}">${svg('star')}</span>`).join('');
      }
    } else {
      clock.textContent = String(session.movesLeft);
      clock.dataset.label = t('moves');
      sub.textContent = `${t('score')} ${session.score}` + (session.freeMoves ? ` · +${session.freeMoves} ${t('moves')}` : '');
      clock.classList.toggle('urgent', session.movesLeft <= 5);
    }
  }

  function flash(text: string): void {
    const el = h('div', { class: 'combo', text });
    root.append(el);
    later(900, () => el.remove());
  }

  function prompt(text: string, cancel?: () => void): void {
    banner.replaceChildren(h('span', { text }), ...(cancel ? [h('button', { class: 'btn small', text: t('cancel'), onclick: cancel })] : []));
    banner.classList.toggle('hidden', !text);
  }
  if (view.tutorial) prompt(t('tut' + level));
  track('board_start', { mode, level: mode === 'adventure' ? level : session.boards });

  /** One card for every obstacle the player has not met yet. */
  function introduce(): void {
    const fresh = session.features().filter(f => !save.seen.includes(f));
    const feature = fresh[0];
    if (!feature) return;
    view.locked = true;
    modal(close => [
      h('div', { class: 'feature-icon' }, icon(FEATURE_ICON[feature])),
      h('h3', { text: t('f_' + feature) }), h('p', { text: t('d_' + feature) }),
      h('button', { class: 'btn primary', text: t('gotIt'), onclick: () => {
        close(); save.seen.push(feature); persist(); view.locked = false; introduce();
      } }),
    ], false);
  }

  // ----- boosters -----
  let armed: Booster | null = null;
  function undo(): void {
    if (session.over || finished || view.locked || pendingBoard) return;
    if (!session.canUndo) { toast(t('noUndo')); return; }
    if (session.undosLeft > 0) session.undosLeft--;
    else if (!spend(ECONOMY.prices.undo)) { toast(t('noCoins')); return; }
    disarm();
    session.undo();
    view.restored();
    sfx('tick'); buzz(20);
    renderTools();
  }

  function renderTools(): void {
    const tool = (kind: string, name: string, image: IconName, badge: HTMLElement, onclick: () => void) =>
      h('button', { class: 'tool t-' + kind, 'aria-label': name, onclick }, h('span', {}, icon(image)), h('em', { text: name }), badge);
    tools.replaceChildren(
      tool('undo', t('undo'), 'undo', session.undosLeft ? h('small', { class: 'count', text: '×' + session.undosLeft }) : h('small', { class: 'price' }, ...coinAmount(ECONOMY.prices.undo)), undo),
      ...BOOSTERS.map(b => tool(b, t(b), BOOSTER_ICON[b],
        save.inventory[b] ? h('small', { class: 'count', text: '×' + save.inventory[b] }) : h('small', { class: 'price' }, ...coinAmount(ECONOMY.prices[b])),
        () => pickBooster(b))),
      tool('hint', t('hint'), 'bulb', h('small', { class: 'price' }, ...coinAmount(ECONOMY.prices.hint)), hint));
  }

  function disarm(): void { armed = null; view.targeting = false; prompt(''); }

  function pickBooster(b: Booster): void {
    if (session.over || finished || view.locked || pendingBoard) return;
    if (!save.inventory[b] && !buyBooster(b)) { offerBooster(b); return; }
    renderTools();
    if (b === 'hammer' || b === 'vacuum') {
      armed = b; view.targeting = true; session.started = true;
      prompt(`${t(b)}: ${t('pickBlock')}`, disarm);
    } else apply(b);
  }

  function useOn(block: Block): void { if (armed) apply(armed, block); }

  function apply(kind: Booster, target?: Block): void {
    if (!save.inventory[kind]) return;
    save.inventory[kind]--;
    progress('boost');
    disarm();
    sfx('boost'); buzz(40);
    session.started = true;
    session.boost(kind, target).forEach(e => view.animateExit(e));
    renderTools();
    if (session.cleared) later(550, clearedBoard);
  }

  function offerBooster(b: Booster): void {
    view.locked = true;
    const done = (close: () => void) => { close(); view.locked = false; renderTools(); };
    modal(close => [
      h('div', { class: 'feature-icon' }, icon(BOOSTER_ICON[b])), h('h3', { text: t(b) }), h('p', { text: t(b + 'Desc') }), h('p', { text: t('noCoins') }),
      h('button', { class: 'btn primary', text: t('freeAd'), onclick: async () => {
        if (await AdManager.rewarded()) { save.inventory[b]++; persist(); }
        done(close);
      } }),
      h('button', { class: 'btn', text: t('cancel'), onclick: () => done(close) }),
    ], false);
  }

  function hint(): void {
    if (session.over || finished || view.locked || pendingBoard) return;
    const move = session.hint();
    if (!move) { toast(t('noHint')); return; }
    if (!spend(ECONOMY.prices.hint)) { toast(t('noCoins')); return; }
    view.showHint(move);
  }

  // ----- outcomes -----
  function clearedBoard(): void {
    if (finished) return;
    pendingBoard = false;
    if (mode === 'classic') {
      const bonus = session.boardBonus();
      progress('levels');
      void submitScore(session.score);
      save.mostBlocks = Math.max(save.mostBlocks, session.released);
      persist();
      flash(t('boardClear', { n: bonus }));
      sfx('win');
      AdManager.countClear();
      later(900, async () => {
        view.locked = true;
        await AdManager.between();
        if (!alive) return;
        session.nextBoard(); view.newBoard(); view.locked = false;
        introduce();
        announceAchievements();
      });
      return;
    }
    win();
  }

  function win(): void {
    finished = true;
    view.locked = true;
    progress('levels');
    AdManager.countClear();
    prompt('');
    const ratio = session.timeLeft / session.timeLimit, stars = session.stars;
    let coins = 0, bonus = 0;
    track('board_win', { mode, level, stars });
    if (mode === 'adventure') {
      bonus = milestoneReward(level, save.stars[level] ?? 0);
      coins = levelReward(stars, ratio, save.stars[level] ?? 0) + bonus;
      save.stars[level] = Math.max(stars, save.stars[level] ?? 0);
      save.unlocked = Math.max(save.unlocked, level + 1);
      if (level <= 5 && !save.tutorialSeen.includes(level)) save.tutorialSeen.push(level);
    } else if (save.dailyDone !== today()) {
      coins = dailyReward(ratio);
      save.dailyDone = today();
      save.dailiesWon++;
    }
    coins = boosted(coins); bonus = boosted(bonus);
    const chest = openStarChest();
    save.bestCombo = Math.max(save.bestCombo, session.maxCombo);
    persist();
    void syncSave();
    void finishInvite();
    sfx('win'); buzz([30, 60, 30, 60, 60]);
    modal(() => [
      h('h3', { text: t('win') }),
      h('div', { class: 'stars', html: [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${i * 0.18}s">${svg('star')}</span>`).join('') }),
      coins ? h('div', { class: 'reward', text: `+${coins}` }, icon('coin')) : h('p', { text: t('dailyDone') }),
      ...(coins && coinMultiplier() > 1 ? [h('p', { text: t('doubled') })] : []),
      ...(bonus ? [h('p', { text: t('milestone', { n: bonus }) })] : []),
      h('p', { class: 'chest', text: chest ? t('chestOpen', { n: CHEST.coins, b: t(chest) }) : t('chestProgress', { n: totalStars() - save.chests * CHEST.stars, m: CHEST.stars }) }),
      ...(mode === 'adventure' 
        ? [h('button', { class: 'btn primary', text: t('next'), onclick: () => void leave({ name: 'play', mode, level: level + 1 }) })] : []),
      h('button', { class: 'btn', text: t('restart'), onclick: () => void leave({ name: 'play', mode, level }) }),
      h('button', { class: 'btn', text: t('share'), onclick: () => void share(mode === 'adventure' ? t('shareLevel', { n: level, s: stars }) : t('shareDaily')) }),
      h('button', { class: 'btn', text: t('home'), onclick: () => void leave({ name: 'home' }) }),
    ], false);
    for (let i = 0; i < stars; i++) later(500 + i * 180, () => sfx('star', i));
    if (coins) addCoins(coins);
    announceAchievements();
  }

  /** Interstitials appear between screens, never during play. */
  let leaving = false;
  async function leave(next: Route): Promise<void> {
    if (leaving) return;
    leaving = true;
    if (next.name !== 'home') await AdManager.between();
    if (alive) go(next);
  }

  const canSkip = () => mode === 'adventure' && level >= save.unlocked;
  const skipButton = () => h('button', { class: 'btn', html: coinText(t('skip', { c: ECONOMY.prices.skip })), onclick: () => {
    if (!spend(ECONOMY.prices.skip)) { toast(t('noCoins')); return; }
    save.unlocked = level + 1; persist();
    go({ name: 'play', mode, level: level + 1 });
  } });

  function resume(): void {
    session.revive();
    view.locked = false;
  }

  function fail(reason: 'time' | 'moves' | 'bomb'): void {
    if (finished) return;
    view.locked = true;
    disarm();
    sfx('lose');
    track('board_fail', { mode, level, reason });
    const canRevive = session.revives < RULES.maxRevives;
    modal(close => [
      h('h3', { text: reason === 'bomb' ? t('boom') : reason === 'time' ? t('timeUp') : t('noMoves') }),
      h('p', { text: session.timed ? `+${RULES.reviveSeconds}s` : `+${RULES.reviveMoves} ${t('moves')}` }),
      ...(canRevive ? [
        h('button', { class: 'btn primary', html: coinText(t('revive', { c: ECONOMY.prices.revive })), onclick: () => {
          if (!spend(ECONOMY.prices.revive)) { toast(t('noCoins')); return; }
          close(); resume();
        } }),
        h('button', { class: 'btn ad', text: t('reviveAd'), onclick: async () => {
          if (await AdManager.rewarded()) { close(); resume(); }
          else toast(AdManager.lastError || t('adFail'));
        } }),
      ] : []),
      ...(canSkip() ? [skipButton()] : []),
      h('button', { class: 'btn', text: t('giveUp'), onclick: () => { close(); gameOver(); } }),
    ], false);
  }

  function gameOver(): void {
    finished = true;
    if (mode !== 'classic') { go({ name: mode === 'adventure' ? 'levels' : 'home' }); return; }
    const record = session.score > save.highScore;
    const coins = record && session.score > 0 ? boosted(highScoreReward(session.score)) : 0;
    if (record) save.highScore = session.score;
    recordRun();
    modal(() => [
      h('h3', { text: record ? t('newHigh') : t('noMoves') }),
      h('div', { class: 'final', text: String(session.score) }),
      h('p', { text: `${t('mostBlocks')}: ${session.released} · ${t('bestCombo')}: x${session.maxCombo}` }),
      h('button', { class: 'btn primary', text: t('playAgain'), onclick: () => go({ name: 'play', mode }) }),
      h('button', { class: 'btn', text: t('share'), onclick: () => void share(t('shareScore', { n: session.score })) }),
      h('button', { class: 'btn', text: t('home'), onclick: () => go({ name: 'home' }) }),
    ], false);
    if (coins) addCoins(coins);
    announceAchievements();
  }

  function recordRun(): void {
    if (session.score <= 0) return;
    save.leaderboard = [...save.leaderboard, { score: session.score, boards: session.boards, date: today() }]
      .sort((a, b) => b.score - a.score).slice(0, 5);
    save.mostBlocks = Math.max(save.mostBlocks, session.released);
    persist();
    void submitScore(session.score);
  }

  function pause(): void {
    if (finished || session.over || view.locked) return;
    view.locked = true;
    disarm();
    modal(close => [
      h('h3', { text: t('paused') }),
      h('button', { class: 'btn primary', text: t('resume'), onclick: () => { close(); view.locked = false; } }),
      ...(mode === 'classic'
        ? [h('button', { class: 'btn', text: t('giveUp'), onclick: () => { close(); session.over = true; gameOver(); } })]
        : [h('button', { class: 'btn', text: t('restart'), onclick: () => go({ name: 'play', mode, level }) })]),
      ...(canSkip() ? [skipButton()] : []),
      h('button', { class: 'btn', text: t('home'), onclick: () => {
        if (mode === 'classic') { save.highScore = Math.max(save.highScore, session.score); recordRun(); persist(); }
        go({ name: 'home' });
      } }),
    ], false);
  }

  const hidden = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', hidden);
  onBack(() => { if (!view.locked) pause(); });
  renderTools();
  updateHud();
  introduce();

  return () => {
    alive = false;
    view.destroy();
    stopScenery?.();
    timeouts.forEach(clearTimeout);
    document.removeEventListener('visibilitychange', hidden);
  };
});
