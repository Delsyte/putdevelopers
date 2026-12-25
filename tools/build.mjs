// dist/ = public/ + compiled TypeScript. Works for GitHub Pages and Capacitor.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';

// A partial upload gives a blank app, so fail early and say what is missing.
const required = ['public/index.html', 'public/styles.css', 'public/icon.png', 'public/data/levels.json', 'src/main.ts', 'src/ads/AdManager.ts', 'src/ads/startio.ts', 'android-src/MainActivity.java', 'android-src/StartioPlugin.java', 'src/ui/icons.ts', 'src/cloud/online.ts', 'src/cloud/rest.ts', 'src/screens/social.ts', 'public/admin/index.html', 'src/share.ts', 'src/game/themes.ts', 'src/game/scenery.ts', 'src/data/skins.ts', 'src/game/skins.ts', 'src/game/effects.ts', 'src/game/cache.ts', 'src/audio.ts', 'src/synth.ts', 'src/tracks.ts', 'src/packs.ts', 'src/media.ts', 'src/screens/studio.ts', 'public/fonts/Poppins-Bold.ttf'];
const missing = required.filter(f => !existsSync(f));
if (missing.length) { console.error('Missing files:\n  ' + missing.join('\n  ')); process.exit(1); }

rmSync('dist', { recursive: true, force: true });
execSync('tsc -p tsconfig.json', { stdio: 'inherit', env: { ...process.env, PATH: `node_modules/.bin:${process.env.PATH}` } });
cpSync('public', 'dist', { recursive: true });
writeFileSync('dist/.nojekyll', '');

const { policy } = await import('../dist/js/privacy.js');
writeFileSync('dist/privacy.html', `<!DOCTYPE html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy Policy · Prisma Slide</title><body style="font:16px/1.6 system-ui;max-width:640px;margin:0 auto;padding:20px">
<h1>Kebijakan Privasi Prisma Slide</h1>${policy('id')}<hr><h1>Privacy Policy</h1>${policy('en')}</body></html>`);
// Online features switch on when the Firebase file is supplied; no code edits needed.
if (process.env.GOOGLE_SERVICES_JSON) {
  const g = JSON.parse(process.env.GOOGLE_SERVICES_JSON);
  const apiKey = g.client?.[0]?.api_key?.[0]?.current_key, projectId = g.project_info?.project_id;
  if (!apiKey || !projectId) { console.error('GOOGLE_SERVICES_JSON has no api_key or project_id'); process.exit(1); }
  writeFileSync('dist/cloud.json', JSON.stringify({ apiKey, projectId }));
}
console.log('Built dist/');
