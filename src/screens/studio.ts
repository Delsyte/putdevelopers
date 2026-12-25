/** "Open custom music": built-in songs, sound packs and a song from the phone. */
import { buzz, preview, reloadSong, sfx, songName as currentSong, syncMusic } from '../audio.js';
import { persist, save } from '../data/save.js';
import { spend } from '../data/economy.js';
import { t } from '../i18n.js';
import { MAX_SONG_BYTES, saveSong } from '../media.js';
import { header, refresh, register } from '../ui/app.js';
import { coinAmount, h, icon, modal, toast } from '../ui/dom.js';

export const STUDIO_PRICE = 10000;

type Entry = [id: string, name: [string, string], about: [string, string]];
const SONGS: Entry[] = [
  ['default', ['Bawaan', 'Original'], ['Musik asli game', 'The game music']],
  ['santai', ['Santai', 'Chill'], ['Marimba tenang', 'Easy marimba']],
  ['ceria', ['Ceria', 'Cheerful'], ['Lincah dan semangat', 'Bouncy and bright']],
  ['lofi', ['Lo-fi', 'Lo-fi'], ['Ketukan malas yang adem', 'Lazy swung beat']],
  ['chiptune', ['Chiptune', 'Chiptune'], ['Ala game jadul', 'Retro game']],
  ['malam', ['Malam', 'Night'], ['Seruling pelan', 'Slow flute']],
];
const SOUND_PACKS: Entry[] = [
  ['default', ['Bawaan', 'Original'], ['Suara asli game', 'The game sounds']],
  ['kristal', ['Kristal', 'Crystal'], ['Denting berkilau', 'Sparkling chimes']],
  ['kayu', ['Kayu', 'Wood'], ['Ketukan kayu hangat', 'Warm wooden knocks']],
  ['gelembung', ['Gelembung', 'Bubble'], ['Letupan lucu', 'Playful pops']],
  ['bit8', ['8-bit', '8-bit'], ['Bunyi konsol lama', 'Old console beeps']],
];

register('studio', root => {
  const lang = save.settings.lang === 'id' ? 0 : 1;
  const body = h('div', { class: 'scroll' });

  if (!save.studio) {
    body.append(h('div', { class: 'banner-card' }, icon('note'), h('h3', { text: t('openStudio') }), h('p', { text: t('studioPitch') }),
      h('button', { class: 'btn gold', onclick: unlock }, ...coinAmount(STUDIO_PRICE))));
  }

  function unlock(): void {
    if (save.coins < STUDIO_PRICE) { sfx('deny'); toast(t('needCoins', { n: STUDIO_PRICE - save.coins })); return; }
    modal(close => [
      h('h3', { text: t('unlockAsk') }), h('p', { text: t('studioDesc') }),
      h('button', { class: 'btn primary', onclick: () => {
        close();
        if (save.studio || !spend(STUDIO_PRICE)) return;
        save.studio = true; persist();
        sfx('buy'); buzz(40); toast(t('unlocked_')); refresh();
      } }, ...coinAmount(STUDIO_PRICE)),
      h('button', { class: 'btn', text: t('cancel'), onclick: close }),
    ]);
  }

  function list(entries: Entry[], kind: 'track' | 'pack'): void {
    for (const [id, name, about] of entries) {
      const on = (save.studio ? save[kind] : 'default') === id;
      const listen = h('button', { class: 'btn small', text: t('listen'), onclick: () => {
        if (kind === 'track') preview(id);
        else { sfx('exit', 0, id); window.setTimeout(() => sfx('coin', 0, id), 550); window.setTimeout(() => sfx('win', 0, id), 1100); }
      } });
      const use = !save.studio ? null : h('button', { class: 'btn small' + (on ? '' : ' primary'), text: on ? t('used') : t('use'), disabled: on, onclick: () => {
        save[kind] = id;
        if (kind === 'track') save.settings.music = true; else save.settings.sfx = true;
        persist();
        if (kind === 'track') preview(null); else sfx('buy');
        refresh();
      } });
      body.append(h('div', { class: 'row choice' + (on ? ' on' : '') },
        h('div', { class: 'row-text' }, h('b', { text: name[lang] }), h('small', { text: about[lang] })), listen, use));
    }
  }

  body.append(h('h3', { class: 'chapter', text: t('songs') }));
  list(SONGS, 'track');

  // ----- the player's own song -----
  const songName = h('small', { text: t('noSong') });
  const input = h('input', { type: 'file', accept: 'audio/*', class: 'hidden' });
  const pick = h('button', { class: 'btn small primary', text: t('pickSong'), disabled: !save.studio, onclick: () => input.click() });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_SONG_BYTES) { toast(t('songBig')); return; }
    if (file.type && !new Audio().canPlayType(file.type) && !file.type.startsWith('audio/')) { toast(t('songBad')); return; }
    try {
      await saveSong({ blob: file, name: file.name });
      save.track = 'phone'; save.settings.music = true; persist();
      await reloadSong();
      preview(null);
      refresh();
    } catch { toast(t('songBad')); }
  });
  const usingPhone = save.studio && save.track === 'phone';
  body.append(h('h3', { class: 'chapter', text: t('mySong') }),
    h('div', { class: 'row choice' + (usingPhone ? ' on' : '') }, h('div', { class: 'row-text' }, h('b', { text: t('mySong') }), songName), pick, input),
    h('p', { class: 'note', text: t('songPrivate') }));
  if (currentSong()) { songName.textContent = currentSong(); pick.textContent = t('changeSong'); }

  body.append(h('h3', { class: 'chapter', text: t('packs') }));
  list(SOUND_PACKS, 'pack');

  root.append(header(t('studio')), body);
  return () => { preview(null); syncMusic(); };
});
