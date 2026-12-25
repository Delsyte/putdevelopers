/** One source for the in-app screen and the public privacy.html page. */
import { APP } from './config.js';

export const UPDATED = '2026-12-26';

export function policy(lang: 'id' | 'en'): string {
  const who = APP.developer;
  const mail = APP.contactEmail || (lang === 'id' ? '[isi email kontak]' : '[add contact email]');
  const sections: [string, string][] = lang === 'id' ? [
    ['Pendahuluan', `Kebijakan ini menjelaskan bagaimana ${who} ("kami") mengumpulkan, menggunakan, dan melindungi informasi saat Anda memainkan Prisma Slide.`],
    ['Informasi yang kami kumpulkan', `Progres permainan, koin, skor, dan pengaturan. Bila Anda menggunakan fitur online: ID akun, nama pemain, progres, skor event, serta data undangan atau penukaran kode. Alamat email dan kata sandi hanya diperlukan jika Anda memilih mendaftarkan akun. Musik yang Anda pilih dari ponsel tetap berada di perangkat Anda.`],
    ['Cara kami menggunakan informasi', `Untuk menjalankan permainan, menyimpan dan memulihkan progres, menyelenggarakan event dan papan peringkat, mengirim notifikasi yang Anda izinkan, menampilkan iklan, serta memperbaiki kualitas aplikasi. Nama pemain dan skor event dapat dilihat oleh pemain lain.`],
    ['Iklan', `Aplikasi Android menampilkan iklan dari mitra pihak ketiga, yaitu Start.io atau Google AdMob. Mitra tersebut dapat memproses ID iklan, informasi perangkat, perkiraan lokasi, dan alamat IP sesuai kebijakan privasi masing-masing: start.io/policy/privacy-policy dan policies.google.com/privacy. Anda dapat menyetel ulang atau menghapus ID iklan melalui pengaturan Android.`],
    ['Analitik dan laporan gangguan', `Hanya dengan persetujuan Anda, kami mengumpulkan data penggunaan permainan dan laporan gangguan untuk meningkatkan stabilitas. Persetujuan ini dapat dicabut kapan saja di Pengaturan.`],
    ['Berbagi dan keamanan data', `Kami tidak menjual informasi pribadi Anda. Data hanya dibagikan kepada penyedia layanan yang mendukung pengoperasian aplikasi, mitra iklan sebagaimana dijelaskan di atas, atau bila diwajibkan oleh hukum. Data akun dikirim melalui koneksi terenkripsi. Meski demikian, tidak ada metode penyimpanan atau pengiriman yang sepenuhnya bebas risiko.`],
    ['Penyimpanan dan penghapusan data', `Data disimpan selama diperlukan untuk menyediakan layanan. Akun dapat dihapus melalui Pengaturan, Hapus akun. Untuk menghapus skor event atau data lainnya, hubungi kami. Data pada perangkat dapat dihapus melalui Hapus progres atau dengan mencopot aplikasi.`],
    ['Privasi anak', `Kami tidak dengan sengaja mengumpulkan data pribadi anak-anak. Orang tua atau wali dapat menghubungi kami untuk meminta penghapusan.`],
    ['Perubahan kebijakan', `Kebijakan ini dapat diperbarui sewaktu-waktu. Versi terbaru selalu tersedia di dalam aplikasi dan di halaman kebijakan privasi kami.`],
    ['Hubungi kami', `Pertanyaan atau permintaan terkait privasi dapat dikirim ke ${mail}.`],
  ] : [
    ['Introduction', `This policy explains how ${who} ("we") collects, uses and protects information when you play Prisma Slide.`],
    ['Information we collect', `Game progress, coins, scores and settings. If you use online features: an account ID, player name, progress, event scores, and invitation or code redemption data. An email address and password are needed only if you choose to register. Music you pick from your phone stays on your device.`],
    ['How we use information', `To run the game, save and restore progress, host events and leaderboards, send notifications you allow, show ads and improve the app. Player names and event scores are visible to other players.`],
    ['Advertising', `The Android app shows ads from third-party partners, Start.io or Google AdMob. They may process your advertising ID, device information, approximate location and IP address under their own privacy policies: start.io/policy/privacy-policy and policies.google.com/privacy. You can reset or delete your advertising ID in Android settings.`],
    ['Analytics and crash reports', `Only with your consent, we collect gameplay usage data and crash reports to improve stability. You can withdraw consent at any time in Settings.`],
    ['Sharing and security', `We do not sell your personal information. Data is shared only with service providers that help operate the app, advertising partners as described above, or when required by law. Account data is sent over encrypted connections. No method of storage or transmission is completely risk-free.`],
    ['Retention and deletion', `We keep data for as long as needed to provide the service. You can delete your account in Settings, Delete account. To remove event scores or other data, contact us. On-device data can be erased with Reset progress or by uninstalling.`],
    ["Children's privacy", `We do not knowingly collect personal data from children. Parents or guardians can contact us to request deletion.`],
    ['Changes to this policy', `We may update this policy from time to time. The latest version is always available in the app and on our privacy policy page.`],
    ['Contact us', `Send privacy questions or requests to ${mail}.`],
  ];
  const updated = lang === 'id' ? 'Diperbarui' : 'Updated';
  return sections.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('') + `<p><small>${updated}: ${UPDATED}</small></p>`;
}
