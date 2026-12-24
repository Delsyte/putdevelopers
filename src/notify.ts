/** Automatic reminders (scheduled on the phone) and push messages from the admin panel. */
import { save } from './data/save.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const plugin = (name: string): any => (globalThis as any).Capacitor?.Plugins?.[name];

export async function askNotifications(): Promise<void> {
  try {
    const local = plugin('LocalNotifications');
    if (!local) return;
    const r = await local.requestPermissions();
    if (r.display !== 'granted') return;
    const push = plugin('FirebaseMessaging');
    if (push) { await push.requestPermissions(); await push.subscribeToTopic({ topic: 'all' }); }
    await scheduleReminders();
  } catch { /* notifications are optional */ }
}

/** Rebuilt whenever the app opens, so an active player is not nagged. */
export async function scheduleReminders(eventEnd = 0): Promise<void> {
  const local = plugin('LocalNotifications');
  if (!local) return;
  try {
    const id = save.settings.lang === 'id';
    const at = (days: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };
    await local.cancel({ notifications: [1, 2, 3, 4].map(n => ({ id: n })) });
    if (!save.settings.notify) return;
    const list = [
      { id: 1, title: id ? 'Bonus harian menunggu' : 'Your daily bonus is waiting', body: id ? 'Ambil koin gratismu hari ini.' : 'Claim your free coins today.', schedule: { at: at(1, 10) } },
      { id: 2, title: id ? 'Balok kangen kamu' : 'The blocks miss you', body: id ? 'Yuk lanjut dari level terakhirmu.' : 'Pick up where you left off.', schedule: { at: at(3, 19) } },
      { id: 3, title: id ? 'Sudah seminggu nih' : 'It has been a week', body: id ? 'Ada tantangan harian baru.' : 'A new daily challenge is ready.', schedule: { at: at(7, 19) } },
    ];
    const warn = eventEnd - 2 * 3_600_000;
    if (warn > Date.now()) list.push({ id: 4, title: id ? 'Event hampir berakhir' : 'Event ends soon', body: id ? 'Sisa 2 jam untuk naik peringkat!' : '2 hours left to climb the ranks!', schedule: { at: new Date(warn) } });
    await local.schedule({ notifications: list });
  } catch { /* permission not granted */ }
}
