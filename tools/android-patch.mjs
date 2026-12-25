// Run after `npx cap add android`: AdMob ID, permissions, portrait, icons, splash,
// version, and Firebase settings when google-services.json is present.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { ADS } from '../dist/js/config.js';

const res = 'android/app/src/main/res';
const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, 'utf8')));
const firebase = existsSync('android/app/google-services.json');

edit('android/app/src/main/AndroidManifest.xml', xml => {
  if (xml.includes('com.google.android.gms.ads.APPLICATION_ID')) return xml;
  const meta = (name, value) => `    <meta-data android:name="${name}" android:value="${value}" />\n    `;
  let extra = meta('com.google.android.gms.ads.APPLICATION_ID', ADS.appId);
  // Collect nothing until the player agrees.
  if (firebase) extra += meta('firebase_analytics_collection_enabled', 'false') + meta('firebase_crashlytics_collection_enabled', 'false');
  return xml.replace('</application>', extra + '</application>')
    .replace('<activity', '<activity\n            android:screenOrientation="portrait"')
    .replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
});

// Our own icons and splash replace the template's.
rmSync(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true });
for (const dir of readdirSync(res)) rmSync(`${res}/${dir}/splash.png`, { force: true });
cpSync('android-res', res, { recursive: true });

// Start.io: SDK, app ID and our bridge plugin.
const appId = JSON.parse(readFileSync('capacitor.config.json', 'utf8')).appId;
const javaDir = `android/app/src/main/java/${appId.replaceAll('.', '/')}`;
for (const name of ['MainActivity.java', 'StartioPlugin.java']) {
  writeFileSync(`${javaDir}/${name}`, readFileSync(`android-src/${name}`, 'utf8').replaceAll('__PACKAGE__', appId).replaceAll('__STARTIO_APP_ID__', ADS.startioAppId));
}
edit('android/app/build.gradle', g => g.includes('com.startapp:inapp-sdk') ? g
  : g.replace(/^dependencies \{/m, "dependencies {\n    implementation 'com.startapp:inapp-sdk:5.+'"));
edit('android/app/src/main/AndroidManifest.xml', xml => {
  if (xml.includes('startappinitprovider')) return xml;
  // The app starts the SDK itself (see MainActivity), so the SDK's own auto-start is switched off.
  const provider = '    <provider android:name="com.startapp.sdk.adsbase.StartAppInitProvider" android:authorities="${applicationId}.startappinitprovider" tools:node="remove" />\n    ';
  return xml.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ')
    .replace('</application>', provider + '</application>')
    .replace('</manifest>', '    <uses-permission android:name="com.google.android.gms.permission.AD_ID" />\n</manifest>');
});

const code = process.env.GITHUB_RUN_NUMBER ?? '1';
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
edit('android/app/build.gradle', g => g.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${version}"`));

if (firebase) {
  edit('android/build.gradle', g => g.includes('firebase-crashlytics-gradle') ? g
    : g.replace(/(\n\s*)(classpath ['"]com\.google\.gms:google-services:[^'"]+['"])/, `$1$2$1classpath 'com.google.firebase:firebase-crashlytics-gradle:3.0.6'`));
  edit('android/app/build.gradle', g => g.includes("com.google.firebase.crashlytics") ? g : g + "\napply plugin: 'com.google.gms.google-services'\napply plugin: 'com.google.firebase.crashlytics'\n");
}
console.log(`Android project patched (versionCode ${code}, firebase ${firebase ? 'on' : 'off'})`);
