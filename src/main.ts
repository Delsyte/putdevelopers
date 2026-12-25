import { AdManager } from './ads/AdManager.js';
import { reloadSong, setMuted, unlockAudio } from './audio.js';
import { loadLevels } from './data/levels.js';
import { startTelemetry } from './telemetry.js';
import './screens/home.js';
import './screens/levels.js';
import './screens/meta.js';
import './screens/play.js';
import './screens/social.js';
import './screens/studio.js';
import { loadLive } from './cloud/online.js';
import { initCloud } from './cloud/rest.js';
import { back, go } from './ui/app.js';
import { startBackground } from './ui/background.js';

async function boot(): Promise<void> {
  const shown = Date.now();
  startTelemetry();
  void reloadSong();
  startBackground(document.getElementById('bg') as HTMLCanvasElement);
  await Promise.all([loadLevels(), initCloud()]);
  await Promise.race([loadLive(), new Promise(r => setTimeout(r, 2500))]);
  go({ name: 'home' });
  // Keep the splash up long enough to be seen, then fade it away.
  setTimeout(() => {
    const splash = document.getElementById('splash');
    splash?.classList.add('done');
    setTimeout(() => splash?.remove(), 500);
  }, Math.max(0, 1500 - (Date.now() - shown)));
  await AdManager.init();

  addEventListener('pointerdown', unlockAudio, { once: true });
  addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
  document.addEventListener('visibilitychange', () => setMuted(document.hidden));

  // Android hardware back button.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app = (window as any).Capacitor?.Plugins?.App;
  void app?.addListener('backButton', () => { if (!back()) void app.exitApp(); });
}

boot().catch(e => {
  console.error(e);
  document.getElementById('splash')?.remove();
  document.getElementById('app')!.textContent = 'Gagal memuat game. Jalankan lewat server (npm start), bukan file://.';
});
