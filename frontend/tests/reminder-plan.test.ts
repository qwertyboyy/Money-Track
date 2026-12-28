import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReminderPlan } from '../src/utils/reminder-plan.ts';
import type { Bill, Debt, Task } from '../src/types/api';

const task = (changes: Partial<Task> = {}): Task => ({ id: 1, title: 'Kirim laporan', description: null, status: 'TODO', progress: 0, priority: 'medium', deadline: '2026-11-17T23:59:00', completed_at: null, is_overdue: false, ...changes });
const debt = (changes: Partial<Debt> = {}): Debt => ({ id: 1, person_name: 'Dina', type: 'debt', amount: 50000, description: null, due_date: '2026-11-17', status: 'pending', ...changes });
const options = { enabled: true, time: '09:00', leadDays: 0 as const };
const now = new Date(2026, 10, 15, 12).getTime();

test('disabled reminders never schedule private task or debt content', () => {
  assert.deepEqual(buildReminderPlan([task()], [debt()], { ...options, enabled: false }, now), []);
});

test('completed tasks, cancelled tasks, paid debts and undated entries do not notify', () => {
  assert.deepEqual(buildReminderPlan([task({ status: 'COMPLETED' }), task({ id: 2, status: 'CANCELLED' }), task({ id: 3, deadline: null })], [debt({ status: 'paid' }), debt({ id: 2, due_date: null })], options, now), []);
});

test('task and debt reminders with the same id remain distinct and use the selected local time', () => {
  const plan = buildReminderPlan([task()], [debt()], options, now);
  assert.deepEqual(plan.map(({ id, at, screen }) => ({ id, at, screen })), [
    { id: 'task-1', at: new Date(2026, 10, 17, 9).getTime(), screen: '/(tabs)/tasks' },
    { id: 'debt-1', at: new Date(2026, 10, 17, 9).getTime(), screen: '/(tabs)/finance' },
  ]);
});

test('one day before reminders respect date boundaries', () => {
  const plan = buildReminderPlan([task({ deadline: '2026-12-01T23:59:00' })], [], { ...options, leadDays: 1 }, now);
  assert.equal(plan[0].at, new Date(2026, 10, 30, 9).getTime());
  assert.equal(plan[0].title, 'Tugas untuk besok');
});

test('past reminder times and malformed dates are skipped instead of firing immediately', () => {
  assert.deepEqual(buildReminderPlan([task({ deadline: '2026-11-15T23:59:00' }), task({ id: 2, deadline: 'invalid' })], [debt({ due_date: 'invalid' })], options, now), []);
  assert.deepEqual(buildReminderPlan([task()], [], { ...options, time: '25:80' }, now), []);
});

test('duplicate records notify once and earliest 60 reminders fit device scheduling limits', () => {
  const tasks = Array.from({ length: 75 }, (_, index) => task({ id: index, deadline: new Date(2026, 10, 17 + index, 23).toISOString() }));
  const plan = buildReminderPlan([...tasks.toReversed(), tasks[0]], [], options, now);
  assert.equal(plan.length, 60);
  assert.equal(new Set(plan.map((entry) => entry.id)).size, 60);
  assert.equal(plan[0].id, 'task-0');
  assert.equal(plan[59].id, 'task-59');
});

test('an explicit reminder uses its exact instant instead of the global reminder hour', () => {
  const at = new Date(2026, 10, 17, 14, 20).toISOString();
  const plan = buildReminderPlan([task({ reminder_enabled: true, remind_at: at, schedule_date: '2026-11-17' })], [], options, now);
  assert.equal(plan[0].at, new Date(at).getTime());
  assert.equal(plan[0].taskId, 1);
  assert.equal(plan[0].date, '2026-11-17');
  assert.equal(plan[0].title, 'Waktunya mengerjakan tugas');
});

test('an individually disabled reminder stays off even if global reminders are enabled', () => {
  assert.deepEqual(buildReminderPlan([task({ reminder_enabled: false })], [], options, now), []);
});

test('an explicit reminder with missing, invalid or past time is never silently moved', () => {
  assert.deepEqual(buildReminderPlan([
    task({ reminder_enabled: true, remind_at: null }),
    task({ id: 2, reminder_enabled: true, remind_at: 'invalid' }),
    task({ id: 3, reminder_enabled: true, remind_at: new Date(now - 1).toISOString() }),
  ], [], options, now), []);
});

test('recurring occurrences retain separate notification identifiers and completion states', () => {
  const plan = buildReminderPlan([
    task({ id: 1, recurring_schedule_id: 8, status: 'COMPLETED' }),
    task({ id: 2, recurring_schedule_id: 8, reminder_enabled: true, remind_at: new Date(2026, 10, 18, 9).toISOString() }),
    task({ id: 3, recurring_schedule_id: 8, reminder_enabled: true, remind_at: new Date(2026, 10, 19, 9).toISOString() }),
  ], [], options, now);
  assert.deepEqual(plan.map((entry) => entry.id), ['task-2', 'task-3']);
});


test('legacy all-day reminders follow the saved calendar day rather than a UTC conversion', () => {
  const plan = buildReminderPlan([task({ deadline: '2026-11-17T23:59:00Z', schedule_date: '2026-11-17' })], [], options, now);
  assert.equal(plan[0].at, new Date(2026, 10, 17, 9).getTime());
});


const bill = (changes: Partial<Bill> = {}): Bill => ({ id: 8, name: 'Internet', amount: 300000, frequency: 'monthly', start_date: '2026-11-01', reminder_time: '09:00', timezone: 'Asia/Jakarta', reminder_enabled: true, active: true, notes: null, due_dates: ['2026-11-01'], upcoming_dates: ['2026-12-01', '2027-01-01'], reminders: [{ date: '2026-12-01', at: '2026-12-01T02:00:00Z' }, { date: '2027-01-01', at: '2027-01-01T02:00:00Z' }], payments: [], ...changes });

test('monthly bills schedule separate future notifications at their saved timezone and time', () => {
  const plan = buildReminderPlan([], [], options, now, [bill()]);
  assert.deepEqual(plan.map((entry) => entry.id), ['bill-8-2026-12-01', 'bill-8-2027-01-01']);
  assert.equal(plan[0].at, Date.parse('2026-12-01T02:00:00Z'));
  assert.equal(plan[0].billId, 8);
  assert.equal(plan[0].date, '2026-12-01');
});

test('paying one month stops that bill reminder and leaves the following month scheduled', () => {
  const plan = buildReminderPlan([], [], options, now, [bill({ payments: [{ id: 1, due_date: '2026-12-01', payment_date: '2026-11-20', amount: 300000, transaction_id: 1 }] })]);
  assert.deepEqual(plan.map((entry) => entry.date), ['2027-01-01']);
});

test('paused bills and individually disabled bill reminders never notify', () => {
  assert.deepEqual(buildReminderPlan([], [], options, now, [bill({ active: false }), bill({ id: 9, reminder_enabled: false })]), []);
});

test('tasks, debts and bills share the same earliest sixty device notification slots', () => {
  const bills = Array.from({ length: 70 }, (_, index) => bill({ id: index }));
  const plan = buildReminderPlan([task()], [debt()], options, now, bills);
  assert.equal(plan.length, 60);
  assert.equal(plan[0].id, 'task-1');
  assert.equal(plan[1].id, 'debt-1');
});
