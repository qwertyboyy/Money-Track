import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from '@/services/api';
import { ensureNotificationPermission, getReminderItems, loadNotifications, notificationPermissionMessage, syncReminders, snoozeReminder, refreshDeviceReminders } from '@/services/reminders';
import { useAuthStore } from '@/stores/auth-store';
import { useReminderStore } from '@/stores/reminder-store';
import { useLockStore } from '@/stores/lock-store';
import type { ApiResponse, User } from '@/types/api';
import { buildReminderPlan } from '@/utils/reminder-plan';

export function ReminderBridge() {
  const owner = useAuthStore((state) => state.user?.id ?? null);
  const unlocked = useLockStore((state) => state.ready && state.owner === owner && state.configured && !state.locked && !state.error);
  const options = useReminderStore((state) => state.options);
  const hydrated = useReminderStore((state) => state.hydrated && state.owner === owner);
  const hydrate = useReminderStore((state) => state.hydrate);
  const [resume, setResume] = useState(0);
  const queryClient = useQueryClient();
  const items = useQuery({ queryKey: ['reminder-items', owner],
    queryFn: ({ signal }) => getReminderItems(signal),
    enabled: Platform.OS !== 'web' && owner !== null && hydrated && options.enabled,
    refetchInterval: 60_000,
  });

  useEffect(() => { void hydrate(owner); }, [hydrate, owner]);

  useEffect(() => {
    if (!owner) return;
    const refreshProfile = () => {
      api.get<ApiResponse<User>>('/user').then(({ data }) => {
        if (useAuthStore.getState().user?.id === data.data.id) return useAuthStore.getState().updateUser(data.data);
      }).catch(() => {});
    };
    refreshProfile();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshProfile();
      setResume((value) => value + 1);
      void queryClient.invalidateQueries({ queryKey: ['reminder-items'] });
    });
    return () => subscription.remove();
  }, [owner, queryClient]);

  useEffect(() => {
    if (Platform.OS === 'web' || !hydrated) return;
    if (owner !== null && options.enabled && !items.data) return;
    let active = true;
    async function reconcile() {
      try {
        const allowed = owner !== null && options.enabled ? await ensureNotificationPermission(false) : false;
        if (!active) return;
        const plan = allowed && items.data ? buildReminderPlan(items.data.tasks, items.data.debts, options, Date.now(), items.data.bills) : [];
        const count = await syncReminders(plan, owner, options.enabled ? items.data?.tasks : [], options.enabled ? items.data?.bills : []);
        if (active) useReminderStore.setState({ count, status: options.enabled && !allowed ? notificationPermissionMessage() : null });
      } catch (error) { if (active) useReminderStore.setState({ status: error instanceof Error ? error.message : 'Pengingat belum dapat dijadwalkan. Coba lagi dari Pengaturan.' }); }
    }
    void reconcile();
    return () => { active = false; };
  }, [hydrated, owner, options, items.data, resume]);

  useEffect(() => {
    if (Platform.OS === 'web' || !unlocked) return;
    let disposed = false;
    let remove: (() => void) | undefined;
    void loadNotifications().then(async (notifications) => {
      if (disposed) return;
      const handle = async (response: import('expo-notifications').NotificationResponse) => {
        const data = response.notification.request.content.data;
        if (data?.nara !== true || data.owner !== useAuthStore.getState().user?.id) return;
        if (typeof data.taskId === 'number' && response.actionIdentifier === 'complete') {
          await api.post(`/tasks/${data.taskId}/complete`);
          await queryClient.invalidateQueries({ queryKey: ['tasks'] });
          await refreshDeviceReminders();
          await notifications.dismissNotificationAsync(response.notification.request.identifier);
        } else if (typeof data.taskId === 'number' && response.actionIdentifier === 'snooze') {
          const { data: result } = await api.get<ApiResponse<import('@/types/api').Task>>(`/tasks/${data.taskId}`);
          if (result.data.status !== 'COMPLETED' && result.data.status !== 'CANCELLED') await snoozeReminder(response);
          await notifications.dismissNotificationAsync(response.notification.request.identifier);
        }
        if (data.screen === '/(tabs)/tasks' || data.screen === '/(tabs)/finance' || data.screen === '/(tabs)/settings') {
          router.push(typeof data.billId === 'number' ? { pathname: '/(tabs)/finance', params: { tab: 'bills', month: typeof data.date === 'string' ? data.date.slice(0, 7) : '' } } : data.screen === '/(tabs)/tasks' && typeof data.date === 'string' ? { pathname: '/(tabs)/tasks', params: { date: data.date } } : data.screen);
          void notifications.clearLastNotificationResponseAsync();
        }
      };
      const subscription = notifications.addNotificationResponseReceivedListener((response) => { void handle(response).catch((error) => useReminderStore.setState({ status: error instanceof Error ? error.message : 'Aksi pengingat gagal. Coba lagi di kalender.' })); });
      remove = () => subscription.remove();
      const last = await notifications.getLastNotificationResponseAsync();
      if (last && !disposed) await handle(last);
    }).catch(() => {});
    return () => { disposed = true; remove?.(); };
  }, [owner, queryClient, unlocked]);
  return null;
}
