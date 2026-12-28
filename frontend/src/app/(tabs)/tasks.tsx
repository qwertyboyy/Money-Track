import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, ChoiceRow, EmptyState, ErrorState, Icon, LoadingState, PageHeader, Screen } from '@/components/ui-kit';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useTasks } from '@/hooks/use-api-data';
import { api, getApiErrorMessage } from '@/services/api';
import type { Task } from '@/types/api';
import { dateKey, isFinished, monthCells, taskDate, taskTime } from '@/utils/calendar';
import { formatDate, todayDateInput } from '@/utils/format';
import type { Palette } from '@/constants/design';

type Mode = 'calendar' | 'overdue' | 'undated';

export default function TasksScreen() {
  const params = useLocalSearchParams<{ date?: string; view?: string }>();
  return <CalendarTasks key={`${params.date || ''}-${params.view || ''}`} initialDate={params.date} initialView={params.view} />;
}

function CalendarTasks({ initialDate, initialView }: { initialDate?: string; initialView?: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const [selected, setSelected] = useState(initialDate || todayDateInput());
  const [month, setMonth] = useState(() => new Date(`${initialDate || todayDateInput()}T12:00:00`));
  const [mode, setMode] = useState<Mode>(initialView === 'overdue' ? 'overdue' : 'calendar');
  const [notice, setNotice] = useState('');
  const tasks = useTasks();
  const client = useQueryClient();
  const changeStatus = useMutation({
    mutationFn: (task: Task) => task.status === 'COMPLETED'
      ? api.post(`/tasks/${task.id}/progress`, { progress: 0 }) : api.post(`/tasks/${task.id}/complete`),
    onSuccess: async (_, task) => {
      setNotice(task.status === 'COMPLETED' ? 'Tugas dibuka kembali.' : 'Tugas selesai. Ketuk tanda centang untuk mengurungkan.');
      await client.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
  const all = tasks.data ?? [];
  const selectedTasks = all.filter((task) => mode === 'overdue' ? task.is_overdue : mode === 'undated' ? !taskDate(task) : taskDate(task) === selected)
    .sort((a, b) => Number(isFinished(a)) - Number(isFinished(b)) || (a.deadline ?? '').localeCompare(b.deadline ?? ''));
  const cells = monthCells(month);
  const completed = selectedTasks.filter((task) => task.status === 'COMPLETED').length;
  const add = () => router.push({ pathname: '/task-form', params: { date: mode === 'undated' ? '' : selected, undated: mode === 'undated' ? '1' : '0' } });
  function moveMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next); setSelected(dateKey(next));
  }

  return <Screen>
    <PageHeader title="Tugas" subtitle="Pilih tanggal untuk melihat tugasmu." action={<Pressable accessibilityRole="button" accessibilityLabel="Tambah tugas" onPress={add} style={styles.add}><Icon name="plus" color={palette.onPrimary} size={22} /></Pressable>} />
    <ChoiceRow value={mode} onChange={setMode} options={[{ value: 'calendar', label: 'Kalender' }, { value: 'overdue', label: 'Terlambat' }, { value: 'undated', label: 'Tanpa tanggal' }]} />
    {mode === 'calendar' ? <Card style={styles.calendar}>
      <View style={styles.between}>
        <Text style={styles.month}>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month)}</Text>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" onPress={() => { const today = todayDateInput(); setSelected(today); setMonth(new Date(`${today}T12:00:00`)); }} style={styles.today}><Text style={styles.link}>Hari ini</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" onPress={() => moveMonth(-1)} style={styles.nav}><Icon name="chevron-left" size={19} color={palette.ink} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" onPress={() => moveMonth(1)} style={styles.nav}><Icon name="chevron-right" size={19} color={palette.ink} /></Pressable>
        </View>
      </View>
      <View style={styles.grid}>
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => <View key={day} style={styles.cell}><Text style={styles.weekday}>{day}</Text></View>)}
        {cells.map((date, index) => {
          if (!date) return <View key={`blank-${index}`} style={styles.cell} />;
          const entries = all.filter((task) => taskDate(task) === date && task.status !== 'CANCELLED');
          const done = entries.filter((task) => task.status === 'COMPLETED').length;
          const pending = entries.length - done;
          const late = entries.some((task) => task.is_overdue);
          const active = date === selected;
          return <Pressable key={date} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${formatDate(date)}, ${done} selesai, ${pending} belum selesai`} onPress={() => setSelected(date)} style={[styles.cell, active && styles.selected, date === todayDateInput() && !active && styles.current]}>
            <Text style={[styles.day, active && styles.activeDay]}>{Number(date.slice(-2))}</Text>
            <View style={styles.dots}>{pending ? <View style={[styles.dot, { backgroundColor: active ? palette.onPrimary : late ? palette.expense : palette.warning }]} /> : null}{done ? <Icon name="check-circle" size={11} color={active ? palette.onPrimary : palette.income} /> : null}</View>
          </Pressable>;
        })}
      </View>
      <View style={styles.legend}><Text style={styles.meta}>○ Belum selesai</Text><Text style={[styles.meta, { color: palette.income }]}>✓ Selesai</Text><Text style={[styles.meta, { color: palette.expense }]}>● Terlambat</Text></View>
    </Card> : null}
    <View style={styles.between}><View><Text style={styles.heading}>{mode === 'calendar' ? formatDate(selected) : mode === 'overdue' ? 'Tugas yang belum selesai' : 'Tugas tanpa tanggal'}</Text><Text style={styles.meta}>{selectedTasks.length} tugas · {completed} selesai</Text></View><Pressable accessibilityRole="button" onPress={add} style={styles.today}><Text style={styles.link}>+ Tambah</Text></Pressable></View>
    {notice ? <Text accessibilityLiveRegion="polite" style={styles.meta}>{notice}</Text> : null}
    {changeStatus.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(changeStatus.error)}</Text> : null}
    {tasks.isLoading ? <LoadingState /> : tasks.isError ? <ErrorState onRetry={() => tasks.refetch()} /> : selectedTasks.length ? <View style={styles.list}>{selectedTasks.map((task) => <View key={task.id} style={styles.taskRow}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.status === 'COMPLETED', disabled: task.status === 'CANCELLED' || changeStatus.isPending }} accessibilityLabel={`${task.status === 'COMPLETED' ? 'Buka kembali' : 'Selesaikan'} ${task.title}`} disabled={changeStatus.isPending || task.status === 'CANCELLED'} onPress={() => changeStatus.mutate(task)} style={styles.checkbox}><Icon name={task.status === 'COMPLETED' ? 'check-circle' : 'circle'} size={24} color={task.status === 'COMPLETED' ? palette.income : palette.inkMuted} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Rincian ${task.title}`} onPress={() => router.push({ pathname: '/task-form', params: { id: String(task.id) } })} style={styles.taskBody}>
        <Text style={[styles.title, isFinished(task) && styles.done]}>{task.title}</Text>
        <Text style={styles.meta}>{mode !== 'calendar' && taskDate(task) ? `${formatDate(taskDate(task))} · ` : ''}{taskTime(task)}{task.recurring_schedule_id ? ' · Berulang' : ''}{task.reminder_enabled ? ' · Pengingat aktif' : ''}</Text>
        <Text style={[styles.meta, task.is_overdue && styles.error]}>{task.status === 'COMPLETED' ? `Selesai${task.completed_at ? ` · ${formatDate(task.completed_at)}` : ''}` : task.status === 'CANCELLED' ? 'Dibatalkan' : task.is_overdue ? 'Belum selesai · Terlambat' : 'Belum selesai'}</Text>
      </Pressable><Icon name="chevron-right" size={16} color={palette.inkMuted} />
    </View>)}</View> : <EmptyState title="Tidak ada tugas di sini" message={mode === 'calendar' ? 'Pilih tanggal lain untuk melihat riwayat, atau tambahkan rencana baru.' : 'Tugas yang sesuai akan muncul di sini.'} action={<AppButton label="Tambah tugas" variant="secondary" onPress={add} />} />}
  </Screen>;
}

const createStyles = (p: Palette) => StyleSheet.create({
  add: { width: 44, height: 44, borderRadius: 22, backgroundColor: p.primary, alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, row: { flexDirection: 'row', alignItems: 'center' },
  calendar: { gap: 8, padding: 12 }, month: { color: p.ink, fontSize: 17, fontWeight: '700', textTransform: 'capitalize', flexShrink: 1 },
  nav: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }, today: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  link: { color: p.primary, fontSize: 13, fontWeight: '700' }, grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285714%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, gap: 2 },
  selected: { backgroundColor: p.primary }, current: { backgroundColor: p.primarySoft }, weekday: { color: p.inkMuted, fontSize: 11, fontWeight: '600' },
  day: { color: p.ink, fontSize: 15, fontWeight: '600' }, activeDay: { color: p.onPrimary, fontWeight: '800' },
  dots: { height: 12, flexDirection: 'row', alignItems: 'center', gap: 3 }, dot: { width: 5, height: 5, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: p.border },
  heading: { color: p.ink, fontSize: 18, fontWeight: '700' }, meta: { color: p.inkMuted, fontSize: 12, lineHeight: 19 },
  list: { backgroundColor: p.surface, borderRadius: 16, paddingHorizontal: 8 }, taskRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: p.border, minHeight: 92, paddingRight: 10 },
  checkbox: { width: 44, minHeight: 64, alignItems: 'center', justifyContent: 'center' }, taskBody: { flex: 1, gap: 3, paddingVertical: 12, minHeight: 64 },
  title: { color: p.ink, fontSize: 15, lineHeight: 21, fontWeight: '600' }, done: { textDecorationLine: 'line-through', color: p.inkMuted }, error: { color: p.expense },
});
