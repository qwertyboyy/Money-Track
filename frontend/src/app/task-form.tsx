import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, ChoiceRow, ErrorState, Icon, LoadingState, PageHeader, Screen, TextField } from '@/components/ui-kit';
import { DateField } from '@/components/date-field';
import { DetailToggle, RepeatFields, TimeField, validTime } from '@/components/planning-fields';
import { getData } from '@/hooks/use-api-data';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api, getApiErrorMessage } from '@/services/api';
import { enableTaskReminders, refreshDeviceReminders, openAlarmSettings } from '@/services/reminders';
import { useAuthStore } from '@/stores/auth-store';
import type { Frequency, Task } from '@/types/api';
import type { Palette } from '@/constants/design';
import { dateKey, taskDate } from '@/utils/calendar';
import { todayDateInput } from '@/utils/format';

export default function TaskFormScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string; undated?: string }>();
  const token = useAuthStore((state) => state.token);
  const task = useQuery({ queryKey: ['task', params.id], queryFn: () => getData<Task>(`/tasks/${params.id}`), enabled: !!params.id });
  if (!token) return <Redirect href="/(auth)/login" />;
  if (params.id && task.isLoading) return <Screen><LoadingState /></Screen>;
  if (params.id && task.isError) return <Screen><ErrorState onRetry={() => task.refetch()} /><AppButton label="Kembali" onPress={() => router.back()} /></Screen>;
  return <TaskEditor key={params.id || 'new'} task={task.data} initialDate={params.undated === '1' ? '' : params.date || todayDateInput()} />;
}

function TaskEditor({ task, initialDate }: { task?: Task; initialDate: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const [title, setTitle] = useState(task?.title ?? '');
  const [date, setDate] = useState(task ? taskDate(task) ?? '' : initialDate);
  const [time, setTime] = useState(task?.all_day === false && task.deadline ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(task.deadline)) : '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<Task['priority']>(task?.priority ?? 'medium');
  const [details, setDetails] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>('none');
  const [until, setUntil] = useState('');
  const [reminder, setReminder] = useState(task?.reminder_enabled && task.status !== 'COMPLETED' && task.status !== 'CANCELLED' ? 'custom' : 'off');
  const [reminderTime, setReminderTime] = useState('09:00');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const client = useQueryClient();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const valid = !!title.trim() && (!time || validTime(time)) && (reminder === 'off' || (date && (time || validTime(reminderTime)))) && (!until || until >= date);
  const invalidate = () => Promise.all(['tasks', 'task', 'recurring-schedules', 'reminder-items'].map((key) => client.invalidateQueries({ queryKey: [key] })));
  const save = useMutation({
    mutationFn: async () => {
      const deadline = date ? new Date(`${date}T${time || '23:59'}:00`) : null;
      let remindAt: string | null = null;
      if (reminder !== 'off' && deadline) {
        remindAt = reminder === 'custom' && task?.remind_at ? task.remind_at : new Date((time ? deadline : new Date(`${date}T${reminderTime}:00`)).getTime() - Number(reminder === 'custom' ? 0 : reminder) * 60_000).toISOString();
        if (new Date(remindAt).getTime() <= Date.now()) throw new Error('Pilih waktu pengingat yang belum lewat.');
        await enableTaskReminders();
      }
      const data = { title: title.trim(), description: description.trim() || null, priority,
        deadline: deadline?.toISOString() ?? null, occurrence_date: date || null, all_day: !time,
        reminder_enabled: !!remindAt, remind_at: remindAt,
        ...(task ? { status: task.status, progress: task.progress } : { recurrence: date ? frequency : 'none', recurrence_until: until || null, timezone }),
      };
      return task ? api.put(`/tasks/${task.id}`, data) : api.post('/tasks', data);
    },
    onSuccess: async () => {
      await invalidate();
      try { await refreshDeviceReminders(); }
      catch (error) { Alert.alert('Tugas tersimpan, pengingat perlu diperiksa', error instanceof Error ? error.message : 'Buka Pengaturan untuk mencoba kembali.'); }
      router.back();
    },
  });
  const remove = useMutation({ mutationFn: () => api.delete(`/tasks/${task!.id}`), onSuccess: async () => { await invalidate(); await refreshDeviceReminders().catch(() => {}); router.back(); } });
  const stop = useMutation({ mutationFn: () => api.delete(`/recurring-schedules/${task!.recurring_schedule_id}`), onSuccess: async () => { await invalidate(); await refreshDeviceReminders().catch(() => {}); router.back(); } });
  const busy = save.isPending || remove.isPending || stop.isPending;
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  function chooseDate(value: string) { setDate(value); if (reminder === 'custom') setReminder('0'); if (!value) { setReminder('off'); setFrequency('none'); setUntil(''); setTime(''); } }

  return <Screen>
    <PageHeader title={task ? 'Ubah tugas' : 'Tambah tugas'} subtitle={task?.status === 'COMPLETED' ? 'Tugas ini sudah selesai.' : 'Isi nama tugas dan pilih tanggalnya.'} action={<Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={() => router.back()} style={styles.close}><Icon name="x" color={palette.ink} size={20} /></Pressable>} />
    <Card>
      <TextField label="Nama tugas" value={title} onChangeText={setTitle} placeholder="Contoh: Kirim laporan" autoFocus={!task} maxLength={255} />
      <ChoiceRow value={date === todayDateInput() ? 'today' : date === dateKey(tomorrow) ? 'tomorrow' : !date ? 'none' : 'other'} onChange={(value) => chooseDate(value === 'today' ? todayDateInput() : value === 'tomorrow' ? dateKey(tomorrow) : value === 'none' ? '' : date || todayDateInput())} options={[{ value: 'today', label: 'Hari ini' }, { value: 'tomorrow', label: 'Besok' }, { value: 'none', label: 'Tanpa tanggal' }]} />
      <DateField label="Tanggal" value={date} onChange={chooseDate} optional />
      {date ? time ? <><TimeField label="Jam mengerjakan" value={time} onChange={(value) => { setTime(value); if (reminder === 'custom') setReminder('0'); }} /><AppButton label="Tanpa jam / kapan saja" variant="ghost" onPress={() => setTime('')} /></> : <AppButton label="+ Tambah jam" variant="ghost" onPress={() => setTime('09:00')} /> : null}
      {date && Platform.OS !== 'web' && task?.status !== 'COMPLETED' ? <View style={styles.stack}>
        <Text style={styles.label}>Ingatkan saya lewat notifikasi</Text>
        <ChoiceRow value={reminder} onChange={setReminder} options={[{ value: 'off', label: 'Tidak ada' }, { value: '0', label: time ? 'Tepat waktu' : 'Pada tanggal ini' }, { value: '10', label: '10 menit sebelum' }, ...(task?.remind_at ? [{ value: 'custom', label: 'Jadwal tersimpan' }] : [])]} />
        {reminder !== 'off' && !time ? <TimeField label="Jam pengingat" value={reminderTime} onChange={setReminderTime} /> : null}
        {reminder === 'custom' && task?.remind_at ? <Text style={styles.meta}>{new Date(task.remind_at).toLocaleString('id-ID')}</Text> : null}
        {reminder !== 'off' && Platform.OS === 'android' ? <AppButton label="Izin Alarm & pengingat" variant="ghost" onPress={() => void openAlarmSettings().catch((error) => Alert.alert('Izin alarm', getApiErrorMessage(error)))} /> : null}
        <Text style={styles.meta}>Notifikasi berbunyi dan bergetar di HP, termasuk saat aplikasi ditutup. Sesuaikan izin notifikasi dan suara HP.</Text>
      </View> : Platform.OS === 'web' ? <Text style={styles.meta}>Atur pengingat berbunyi melalui aplikasi NARA di HP.</Text> : null}
      <DetailToggle open={details} onPress={() => setDetails(!details)} />
      {details ? <>
        <TextField label="Keterangan (boleh dikosongkan)" value={description} onChangeText={setDescription} multiline maxLength={5000} />
        <Text style={styles.label}>Prioritas</Text><ChoiceRow value={priority} onChange={setPriority} options={[{ value: 'low', label: 'Rendah' }, { value: 'medium', label: 'Sedang' }, { value: 'high', label: 'Tinggi' }]} />
        {date && !task ? <RepeatFields value={frequency} until={until} onChange={(value) => { setFrequency(value); if (value === 'none') setUntil(''); }} onUntilChange={setUntil} /> : null}
        {task?.recurring_schedule_id ? <><Text style={styles.meta}>Perubahan berlaku untuk tugas pada tanggal ini.</Text><AppButton label={stop.isPending ? 'Menghentikan…' : 'Hentikan pengulangan berikutnya'} disabled={busy} variant="secondary" onPress={() => stop.mutate()} /></> : null}
      </> : null}
      {save.isError || remove.isError || stop.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error || remove.error || stop.error)}</Text> : null}
      <AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan tugas'} disabled={!valid || busy} onPress={() => save.mutate()} />
      {task ? deleteConfirm ? <><Text style={styles.meta}>Hapus tugas tanggal ini beserta riwayatnya?</Text><AppButton label="Ya, hapus tugas" variant="danger" disabled={busy} onPress={() => remove.mutate()} /><AppButton label="Batal" variant="ghost" disabled={busy} onPress={() => setDeleteConfirm(false)} /></> : <AppButton label="Hapus tugas ini" variant="ghost" onPress={() => setDeleteConfirm(true)} /> : null}
    </Card>
  </Screen>;
}

const createStyles = (p: Palette) => StyleSheet.create({ close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, stack: { gap: 10 }, label: { fontSize: 13, fontWeight: '700', color: p.ink }, meta: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, error: { color: p.expense, fontSize: 13, lineHeight: 20 } });
