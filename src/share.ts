/** Opens the phone's share sheet (WhatsApp, Telegram, anything installed). */
import { APP } from './config.js';
import { t } from './i18n.js';
import { toast } from './ui/dom.js';

export async function share(text: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const native = (window as any).Capacitor?.Plugins?.Share;
  const data = { title: 'Prisma Slide', text, url: APP.shareUrl };
  try {
    if (native) await native.share(data);
    else if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(`${text} ${APP.shareUrl}`); toast(t('copied')); }
  } catch { /* the player closed the sheet */ }
}
