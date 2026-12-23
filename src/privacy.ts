/** One source for the in-app screen and the public privacy.html page. */
import { APP } from './config.js';

export const UPDATED = '2026-12-23';

export function policy(lang: 'id' | 'en'): string {
  const who = APP.developer;
  const mail = APP.contactEmail || (lang === 'id' ? '[isi email kontak]' : '[add contact email]');
  const sections: [string, string][] = lang === 'id' ? [
    ['Siapa kami', `Prisma Slide dibuat oleh ${who}. Kontak: ${mail}.`],
    ['Data di perangkat', 'Progres, koin, skor, dan pengaturan disimpan di perangkat Anda. Kami tidak meminta akun, nama, atau kontak Anda.'],
    ['Iklan', 'Aplikasi Android menampilkan iklan Google AdMob. Google dapat memproses ID iklan, info perangkat, dan alamat IP. Lihat policies.google.com/privacy.'],
    ['Analitik dan crash', 'Hanya jika Anda mengizinkan: kejadian permainan (mulai, menang, kalah) dan laporan error anonim, dikirim lewat Google Firebase bila tersedia. Bisa dimatikan di Pengaturan.'],
    ['Anak-anak', 'Kami tidak sengaja mengumpulkan data pribadi anak-anak.'],
    ['Hak Anda', 'Hapus data game lewat Pengaturan, Hapus progres, atau copot aplikasi. Untuk pertanyaan atau permintaan penghapusan data, hubungi email di atas.'],
  ] : [
    ['Who we are', `Prisma Slide is made by ${who}. Contact: ${mail}.`],
    ['Data on your device', 'Progress, coins, scores and settings stay on your device. We ask for no account, name or contacts.'],
    ['Ads', 'The Android app shows Google AdMob ads. Google may process your advertising ID, device information and IP address. See policies.google.com/privacy.'],
    ['Analytics and crashes', 'Only with your consent: game events (start, win, fail) and anonymous error reports, sent through Google Firebase when included. You can turn this off in Settings.'],
    ['Children', 'We do not knowingly collect personal data from children.'],
    ['Your choices', 'Delete game data with Settings, Reset progress, or by uninstalling. For questions or deletion requests, use the email above.'],
  ];
  const updated = lang === 'id' ? 'Diperbarui' : 'Updated';
  return sections.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('') + `<p><small>${updated}: ${UPDATED}</small></p>`;
}
