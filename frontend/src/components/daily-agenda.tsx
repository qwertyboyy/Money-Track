import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton, ErrorState, LoadingState } from '@/components/ui-kit';
import { PrivateAmount } from '@/components/private-amount';
import { useDebts, useTasks } from '@/hooks/use-api-data';
import { useThemedStyles } from '@/hooks/use-app-theme';
import { api, getApiErrorMessage } from '@/services/api';
import type { Palette } from '@/constants/design';
import { isFinished, taskDate, taskTime } from '@/utils/calendar';
import { todayDateInput, formatDate } from '@/utils/format';

export function DailyAgenda() {
  const styles = useThemedStyles(createStyles);
  const tasks = useTasks();
  const debts = useDebts();
  const client = useQueryClient();
  const complete = useMutation({ mutationFn: (id: number) => api.post(`/tasks/${id}/complete`), onSuccess: () => client.invalidateQueries({ queryKey: ['tasks'] }) });
  const today = todayDateInput();
  const pending = (tasks.data ?? []).filter((task) => !isFinished(task) && (task.is_overdue || taskDate(task) === today))
    .sort((a, b) => Number(b.is_overdue) - Number(a.is_overdue) || (a.deadline ?? '').localeCompare(b.deadline ?? '')).slice(0, 3);
  const week = new Date(); week.setDate(week.getDate() + 7);
  const due = (debts.data?.items ?? []).filter((debt) => debt.status !== 'paid' && debt.due_date && new Date(`${debt.due_date}T00:00:00`) <= week).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 2);
  return <View style={styles.stack}>
    {tasks.isLoading ? <LoadingState /> : tasks.isError ? <ErrorState onRetry={() => tasks.refetch()} /> : pending.length ? pending.map((task) => <View key={task.id} style={styles.entry}>
      <Text style={styles.title}>{task.title}</Text><Text style={[styles.meta, task.is_overdue && styles.error]}>{task.is_overdue ? `Terlambat · ${formatDate(taskDate(task))}` : `Hari ini · ${taskTime(task)}`}</Text>
      <View style={styles.actions}><AppButton label="Selesai" variant="secondary" disabled={complete.isPending} onPress={() => complete.mutate(task.id)} /><AppButton label="Jadwal ulang" variant="ghost" onPress={() => router.push({ pathname: '/task-form', params: { id: String(task.id) } })} /></View>
    </View>) : <Text style={styles.meta}>Tidak ada tugas mendesak. Pilih tanggal di kalender untuk merencanakan harimu.</Text>}
    {complete.isError ? <Text style={styles.error}>{getApiErrorMessage(complete.error)}</Text> : null}
    {debts.isError ? <ErrorState onRetry={() => debts.refetch()} /> : due.map((debt) => <View key={debt.id} style={styles.entry}>
      <Text style={styles.title}>{debt.type === 'debt' ? 'Bayar ke' : 'Uang dipinjam'} {debt.person_name}</Text>
      <View style={styles.actions}><PrivateAmount value={debt.remaining_amount ?? debt.amount} style={styles.title} /><Text style={styles.meta}>· {formatDate(debt.due_date)}</Text></View>
      <AppButton label="Lihat pinjaman" variant="ghost" onPress={() => router.push({ pathname: '/(tabs)/finance', params: { tab: 'debts' } })} />
    </View>)}
    <AppButton label="Lihat kalender tugas" variant="secondary" onPress={() => router.push('/(tabs)/tasks')} />
  </View>;
}
const createStyles = (p: Palette) => StyleSheet.create({ stack: { gap: 12 }, entry: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: p.border, gap: 6 }, title: { color: p.ink, fontSize: 15, lineHeight: 22, fontWeight: '600' }, meta: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }, error: { color: p.expense } });
