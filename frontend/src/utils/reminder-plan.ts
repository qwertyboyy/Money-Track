import type { Bill, Debt, Task } from '../types/api';

export type ReminderOptions = { enabled: boolean; time: string; leadDays: 0 | 1 };
export type PlannedReminder = { id: string; title: string; body: string; at: number; screen: '/(tabs)/tasks' | '/(tabs)/finance'; taskId?: number; billId?: number; date?: string; source?: string };
export const defaultReminderOptions: ReminderOptions = { enabled: false, time: '09:00', leadDays: 0 };

export function buildReminderPlan(tasks: Task[], debts: Debt[], options: ReminderOptions, now: number, bills: Bill[] = []): PlannedReminder[] {
  if (!options.enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(options.time)) return [];
  const [hour, minute] = options.time.split(':').map(Number);
  const reminders: PlannedReminder[] = [];
  function reminderTime(value: string, dateOnly: boolean) {
    const date = new Date(dateOnly ? `${value}T12:00:00` : value);
    date.setDate(date.getDate() - options.leadDays);
    date.setHours(hour, minute, 0, 0);
    return date.getTime();
  }
  for (const task of tasks) {
    if (!task.deadline || task.status === 'COMPLETED' || task.status === 'CANCELLED' || task.reminder_enabled === false) continue;
    const explicit = task.reminder_enabled === true;
    const at = explicit ? (task.remind_at ? new Date(task.remind_at).getTime() : NaN) : reminderTime(task.schedule_date ?? task.deadline, !!task.schedule_date);
    if (at <= now || !Number.isFinite(at)) continue;
    reminders.push({ id: `task-${task.id}`, title: explicit ? 'Waktunya mengerjakan tugas' : options.leadDays ? 'Tugas untuk besok' : 'Tugas hari ini', body: task.title, at, screen: '/(tabs)/tasks', taskId: task.id, date: task.schedule_date ?? undefined, source: task.remind_at ?? task.deadline });
  }
  for (const debt of debts) {
    if (!debt.due_date || debt.status === 'paid') continue;
    const at = reminderTime(debt.due_date, true);
    if (at <= now || !Number.isFinite(at)) continue;
    reminders.push({ id: `debt-${debt.id}`, title: options.leadDays ? 'Jatuh tempo besok' : 'Jatuh tempo hari ini', body: `${debt.type === 'debt' ? 'Hutang ke' : 'Piutang dari'} ${debt.person_name}`, at, screen: '/(tabs)/finance' });
  }
  for (const bill of bills) {
    if (!bill.active || !bill.reminder_enabled) continue;
    const paid = new Set(bill.payments.map((payment) => payment.due_date));
    for (const reminder of bill.reminders) {
      const at = new Date(reminder.at).getTime();
      if (paid.has(reminder.date) || at <= now || !Number.isFinite(at)) continue;
      reminders.push({ id: 'bill-' + bill.id + '-' + reminder.date, title: 'Pengingat bayar tagihan', body: bill.name, at, screen: '/(tabs)/finance', billId: bill.id, date: reminder.date });
    }
  }
  return [...new Map(reminders.map((item) => [item.id, item])).values()].sort((a, b) => a.at - b.at).slice(0, 60);
}
