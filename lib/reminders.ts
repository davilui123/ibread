import { getLocalDateString } from './gamification';

export interface StreakReminderConfig {
  enabled: boolean;
  time: string; // HH:MM (24h)
}

const DEFAULT_REMINDER: StreakReminderConfig = {
  enabled: false,
  time: '20:30',
};

export function getReminderConfig(userId: string): StreakReminderConfig {
  if (typeof window === 'undefined' || !userId) return DEFAULT_REMINDER;
  try {
    const raw = localStorage.getItem(`ibread_reminder_cfg_${userId}`);
    if (!raw) return DEFAULT_REMINDER;
    const parsed = JSON.parse(raw) as Partial<StreakReminderConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      time: typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time) ? parsed.time : '20:30',
    };
  } catch {
    return DEFAULT_REMINDER;
  }
}

export function saveReminderConfig(userId: string, cfg: StreakReminderConfig): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(`ibread_reminder_cfg_${userId}`, JSON.stringify(cfg));
  } catch {
    // silencioso
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestReminderPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showStreakNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: 'ibread-streak-reminder',
        });
        return true;
      }
    }
    new Notification(title, { body, icon: '/icon-192.png' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifica se passou do horário configurado hoje e o leitor ainda não garantiu o streak do dia.
 * Dispara no máximo uma vez por dia.
 */
export async function checkAndFireDailyReminder(
  userId: string,
  lastReadDate: string | null | undefined,
  streakCount: number
): Promise<boolean> {
  if (typeof window === 'undefined' || !userId) return false;
  const cfg = getReminderConfig(userId);
  if (!cfg.enabled) return false;
  if (getNotificationPermissionState() !== 'granted') return false;

  const today = getLocalDateString();
  if (lastReadDate === today) return false; // Já garantiu a leitura hoje!

  const lastSentKey = `ibread_reminder_last_sent_${userId}`;
  try {
    if (localStorage.getItem(lastSentKey) === today) return false;
  } catch {
    return false;
  }

  const [targetH, targetM] = cfg.time.split(':').map(Number);
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const targetMins = (targetH || 20) * 60 + (targetM || 30);

  if (currentMins < targetMins) return false;

  const title =
    streakCount > 0
      ? `🔥 Não perca seus ${streakCount} dias seguidos!`
      : '📖 Hora da sua leitura no IBRead';
  const body =
    streakCount > 0
      ? 'Algumas páginas hoje garantem sua sequência no IBRead.'
      : 'Reserve alguns minutos para avançar no seu livro hoje.';

  const sent = await showStreakNotification(title, body);
  if (sent) {
    try {
      localStorage.setItem(lastSentKey, today);
    } catch {
      // silencioso
    }
  }
  return sent;
}
