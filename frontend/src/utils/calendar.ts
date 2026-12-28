import type { Task } from '../types/api';

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function taskDate(task: Task): string | null {
  return task.schedule_date ?? (task.deadline ? dateKey(new Date(task.deadline)) : null);
}

export function monthCells(month: Date): (string | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const leading = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: Math.ceil((leading + days) / 7) * 7 }, (_, index) => {
    const day = index - leading + 1;
    return day < 1 || day > days ? null : dateKey(new Date(month.getFullYear(), month.getMonth(), day));
  });
}

export function isFinished(task: Task): boolean {
  return task.status === 'COMPLETED' || task.status === 'CANCELLED';
}

export function taskTime(task: Task): string {
  if (!task.deadline || task.all_day !== false) return 'Kapan saja';
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(task.deadline));
}
