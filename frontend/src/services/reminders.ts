import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { api } from '@/services/api';
import type { ApiResponse, Bill, Debt, Paginated, Task } from '@/types/api';
import { buildReminderPlan, type PlannedReminder } from '@/utils/reminder-plan';
import { useReminderStore } from '@/stores/reminder-store';
import { useAuthStore } from '@/stores/auth-store';
import { notificationsAllowed } from '@/utils/notification-permission';

const CHANNEL = 'nara-reminders-v2';
const SOUND = isRunningInExpoGo() ? 'default' : 'nara_reminder.wav';
export const TASK_CATEGORY = 'nara-task-actions';
async function notificationStep<T>(step: string, operation: () => Promise<T>): Promise<T> {
  try { return await operation(); }
  catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const nativeCrash = /NullPointerException|null cannot be cast/i.test(detail);
    const next = nativeCrash && isRunningInExpoGo()
      ? ' Modul native Expo Go mengalami kegagalan. Gunakan development build NARA untuk melanjutkan pengujian.'
      : '';
    throw new Error(`Gagal ${step}.${next}\nDetail: ${detail}`, { cause: error });
  }
}
let notificationModule: Promise<typeof import('expo-notifications')> | undefined;
export function loadNotifications() {
  return notificationModule ??= import('expo-notifications').then(async (module) => {
    module.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
    await module.setNotificationCategoryAsync(TASK_CATEGORY, [
      { identifier: 'complete', buttonTitle: 'Selesai', options: { opensAppToForeground: true } },
      { identifier: 'snooze', buttonTitle: 'Ingatkan 10 menit lagi', options: { opensAppToForeground: true } },
    ]);
    return module;
  }).catch((error: unknown) => { notificationModule = undefined; throw error; });
}

export function notificationAppName(): string {
  return isRunningInExpoGo() ? 'Expo Go' : (Constants.expoConfig?.name ?? 'NARA');
}

export function notificationPermissionMessage(): string {
  return `Notifikasi ${notificationAppName()} belum diizinkan. Buka izin notifikasi, aktifkan “Izinkan notifikasi” serta kanal “Pengingat tugas dan tagihan”, lalu kembali dan coba lagi.`;
}

export async function openNotificationSettings(): Promise<void> {
  const packageName = isRunningInExpoGo() ? 'host.exp.exponent' : Constants.expoConfig?.android?.package;
  if (Platform.OS === 'android' && packageName) {
    try {
      await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
        { key: 'android.provider.extra.APP_PACKAGE', value: packageName },
      ]);
      return;
    } catch { /* Some Android vendors only support the application settings page. */ }
  }
  await Linking.openSettings();
}

export async function ensureNotificationPermission(request = true): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const notifications = await loadNotifications();
  if (Platform.OS === 'android') await notificationStep('membuat kanal notifikasi', () => notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Pengingat tugas dan tagihan', importance: notifications.AndroidImportance.MAX, sound: SOUND, enableVibrate: true, showBadge: true, lockscreenVisibility: notifications.AndroidNotificationVisibility.PUBLIC,
    vibrationPattern: [0, 200, 150, 200], lightColor: '#A9D59F',
  }));
  let permission = await notificationStep('membaca izin notifikasi', () => notifications.getPermissionsAsync());
  if (!notificationsAllowed(permission, Platform.OS) && request && permission.canAskAgain) {
    permission = await notificationStep('meminta izin notifikasi', () => notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: true } }));
  }
  if (!notificationsAllowed(permission, Platform.OS)) return false;
  if (Platform.OS === 'android') {
    const channel = await notificationStep('memeriksa kanal notifikasi', () => notifications.getNotificationChannelAsync(CHANNEL));
    if (channel?.importance === notifications.AndroidImportance.NONE) return false;
  }
  return true;
}

async function getAll<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let last = 1;
  do {
    const response = await api.get<ApiResponse<Paginated<T>>>(`${path}?per_page=100&page=${page}`, { signal });
    items.push(...response.data.data.items);
    last = response.data.data.meta.last_page;
    page++;
  } while (page <= last);
  return items;
}

export async function getReminderItems(signal?: AbortSignal) {
  const [tasks, debts, bills] = await Promise.all([getAll<Task>('/tasks', signal), getAll<Debt>('/debts', signal), getAll<Bill>('/bills', signal)]);
  return { tasks, debts, bills };
}

let syncQueue: Promise<unknown> = Promise.resolve();
let revision = 0;
export function syncReminders(plan: PlannedReminder[], owner: number | null, tasks: Task[] = [], bills: Bill[] = []): Promise<number> {
  const current = ++revision;
  const next = syncQueue.catch(() => {}).then(async () => {
    if (Platform.OS === 'web' || current !== revision) return 0;
    const notifications = await loadNotifications();
    const existing = (await notificationStep('membaca jadwal pengingat', () => notifications.getAllScheduledNotificationsAsync())).filter((item) => item.content.data?.nara === true);
    const reserved = new Set(existing.filter((item) => {
      const data = item.content.data;
      if (owner === null || data?.owner !== owner) return false;
      if (data.kind === 'test') return true;
      const task = tasks.find((entry) => entry.id === data.taskId);
      return data.kind === 'snooze' && task && task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && task.reminder_enabled !== false && data.source === (task.remind_at ?? task.deadline);
    }).map((item) => item.identifier));
    const desired = new Map(plan.slice(0, Math.max(0, 60 - reserved.size)).map((item) => [`nara-${owner}-${item.id}`, item]));
    const retained = new Set<string>();
    for (const item of existing) {
      if (reserved.has(item.identifier)) continue;
      const match = desired.get(item.identifier);
      if (match && item.content.data?.at === match.at && item.content.title === match.title && item.content.body === match.body && item.content.data?.version === 2) retained.add(item.identifier);
      else await notifications.cancelScheduledNotificationAsync(item.identifier);
    }
    for (const [identifier, item] of desired) {
      if (current !== revision) return 0;
      if (retained.has(identifier)) continue;
      await notifications.scheduleNotificationAsync({ identifier,
        content: { title: item.title, body: item.body, sound: SOUND, priority: notifications.AndroidNotificationPriority.MAX, interruptionLevel: 'active', categoryIdentifier: item.taskId ? TASK_CATEGORY : undefined, data: { nara: true, version: 2, owner, screen: item.screen, at: item.at, taskId: item.taskId, billId: item.billId, date: item.date, source: item.source } },
        trigger: { type: notifications.SchedulableTriggerInputTypes.DATE, date: new Date(item.at), channelId: CHANNEL },
      });
    }
    const presented = await notifications.getPresentedNotificationsAsync();
    for (const item of presented) {
      const data = item.request.content.data;
      if (data?.nara !== true) continue;
      const task = tasks.find((entry) => entry.id === data.taskId);
      const bill = bills.find((entry) => entry.id === data.billId);
      const billDone = typeof data.billId === 'number' && (!bill || !bill.active || !bill.reminder_enabled || bill.payments.some((payment) => payment.due_date === data.date));
      if (billDone || owner === null || data.owner !== owner || (typeof data.taskId === 'number' && (!task || task.status === 'COMPLETED' || task.status === 'CANCELLED' || task.reminder_enabled === false))) {
        await notifications.dismissNotificationAsync(item.request.identifier);
      }
    }
    return desired.size + reserved.size;
  });
  syncQueue = next;
  return next;
}

export async function sendTestReminder(owner: number, delaySeconds = 0) {
  if (!await ensureNotificationPermission()) throw new Error(notificationPermissionMessage());
  const notifications = await loadNotifications();
  await notificationStep('menjadwalkan notifikasi percobaan', () => notifications.scheduleNotificationAsync({ identifier: `nara-test-${owner}`,
    content: { title: 'Pengingat NARA sudah aktif', body: 'Tugas dan tagihan akan mengingatkanmu lewat notifikasi di HP.', sound: SOUND, priority: notifications.AndroidNotificationPriority.MAX, data: { nara: true, kind: 'test', owner, screen: '/(tabs)/settings' } },
    trigger: delaySeconds ? { type: notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + delaySeconds * 1000), channelId: CHANNEL } : Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  }));
}

export async function openAlarmSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try { await Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM'); }
  catch { await Linking.openSettings(); }
}

export async function enableTaskReminders(): Promise<void> {
  if (!await ensureNotificationPermission()) throw new Error(notificationPermissionMessage());
  const owner = useAuthStore.getState().user?.id;
  if (!owner) throw new Error('Masuk kembali untuk mengaktifkan pengingat.');
  if (useReminderStore.getState().owner !== owner || !useReminderStore.getState().hydrated) await useReminderStore.getState().hydrate(owner);
  await useReminderStore.getState().update({ enabled: true });
}

export async function refreshDeviceReminders(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const owner = useAuthStore.getState().user?.id ?? null;
  const state = useReminderStore.getState();
  if (!owner || !state.options.enabled) return syncReminders([], owner);
  if (!await ensureNotificationPermission(false)) throw new Error(notificationPermissionMessage());
  const { tasks, debts, bills } = await getReminderItems();
  if (useAuthStore.getState().user?.id !== owner) return 0;
  const count = await syncReminders(buildReminderPlan(tasks, debts, state.options, Date.now(), bills), owner, tasks, bills);
  useReminderStore.setState({ count, status: null });
  return count;
}

export async function snoozeReminder(response: import('expo-notifications').NotificationResponse): Promise<void> {
  const notifications = await loadNotifications();
  const content = response.notification.request.content;
  const data = content.data ?? {};
  const at = Date.now() + 10 * 60_000;
  const owner = useAuthStore.getState().user?.id;
  if (data.owner !== owner) return;
  await notifications.scheduleNotificationAsync({ identifier: `nara-snooze-${owner}-${data.taskId}`, content: { title: content.title, body: content.body, sound: SOUND, categoryIdentifier: TASK_CATEGORY, priority: notifications.AndroidNotificationPriority.MAX, interruptionLevel: 'active', data: { ...data, kind: 'snooze', at } }, trigger: { type: notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL } });
}
