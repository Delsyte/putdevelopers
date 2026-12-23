/** The adventure map: a winding trail that never ends. Level 1 is at the bottom. */
import { save } from '../data/save.js';
import { t } from '../i18n.js';
import { go, header, register } from '../ui/app.js';
import { h, icon } from '../ui/dom.js';
import { svg, type IconName } from '../ui/icons.js';

const STEP = 86, AHEAD = 12, BEHIND = 40;
const THEMES: [string, string, IconName][] = [
  ['#35d07f', '#11713f', 'triangle'], ['#3d8bff', '#174596', 'diamond'], ['#9b6bff', '#55299f', 'square'],
  ['#ff8a34', '#9a4a00', 'plus'], ['#ff4d6d', '#961637', 'heart'], ['#22d3ee', '#0c6f80', 'flower'],
];
let extra = 0;

register('levels', root => {
  const from = Math.max(1, save.unlocked - BEHIND - extra);
  const to = save.unlocked + AHEAD;
  const count = to - from + 1, height = count * STEP + 40;
  const pos = (n: number) => ({ x: 50 + Math.sin(n * 0.9) * 30, y: height - 60 - (n - from) * STEP });

  const trail = Array.from({ length: count }, (_, i) => pos(from + i)).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  const map = h('div', { class: 'map', style: `height:${height}px`,
    html: `<svg class="trail" viewBox="0 0 100 ${height}" preserveAspectRatio="none"><path d="${trail}"/></svg>` });

  let current: HTMLElement | null = null;
  for (let n = from; n <= to; n++) {
    const { x, y } = pos(n), chapter = Math.floor((n - 1) / 10);
    const [color, dark, symbol] = THEMES[chapter % THEMES.length]!;
    const locked = n > save.unlocked, stars = save.stars[n] ?? 0;
    if ((n - 1) % 10 === 0) {
      const side = x > 50 ? 'left' : 'right';
      map.append(h('div', { class: `sign ${side}`, style: `top:${y - 22}px;background:${color}` }, icon(symbol), h('b', { text: t('chapter', { n: chapter + 1 }) })));
    }
    const node = h('button', {
      class: `node${locked ? ' locked' : ''}${n === save.unlocked ? ' current' : ''}`,
      style: `left:${x}%;top:${y}px;--c:${color};--d:${dark}`,
      'aria-label': t('level', { n }),
      onclick: () => { if (!locked) go({ name: 'play', mode: 'adventure', level: n }); },
    }, locked ? icon('lock') : h('b', { text: String(n) }),
      h('small', { html: locked ? '' : [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}">${svg('star')}</span>`).join('') }));
    if (n === save.unlocked) current = node;
    map.append(node);
  }

  const scroll = h('div', { class: 'scroll' }, map);
  if (from > 1) scroll.append(h('button', { class: 'btn', text: t('earlier'), onclick: () => { extra += 100; go({ name: 'levels' }); } }));
  root.append(header(t('adventure')), scroll);
  requestAnimationFrame(() => current?.scrollIntoView({ block: 'center' }));
});
