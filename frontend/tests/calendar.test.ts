import assert from 'node:assert/strict';
import test from 'node:test';
import { dateKey, isFinished, monthCells, taskDate, taskTime } from '../src/utils/calendar.ts';
import type { Task } from '../src/types/api';

const task = (changes: Partial<Task> = {}): Task => ({ id: 1, title: 'Laporan', description: null, priority: 'medium', status: 'TODO', progress: 0, deadline: '2026-11-19T17:30:00Z', completed_at: null, is_overdue: false, ...changes });

test('calendar begins on Monday, pads full weeks, and includes every date once', () => {
  const cells = monthCells(new Date(2026, 10, 1));
  assert.equal(cells.length, 42);
  assert.deepEqual(cells.slice(0, 7), [null, null, null, null, null, null, '2026-11-01']);
  assert.equal(cells.filter(Boolean).length, 30);
  assert.equal(cells[35], '2026-11-30');
});

test('calendar handles leap years and month boundaries', () => {
  const cells = monthCells(new Date(2028, 1, 1));
  assert.ok(cells.includes('2028-02-29'));
  assert.ok(!cells.includes('2028-03-01'));
  assert.equal(dateKey(new Date(2026, 11, 31)), '2026-12-31');
});

test('task history uses its saved calendar date even when UTC falls on the prior day', () => {
  assert.equal(taskDate(task({ schedule_date: '2026-11-20' })), '2026-11-20');
  assert.equal(taskDate(task({ deadline: null })), null);
});

test('completed and cancelled tasks leave the active agenda while preserving their date', () => {
  assert.equal(isFinished(task({ status: 'COMPLETED', schedule_date: '2026-11-20' })), true);
  assert.equal(isFinished(task({ status: 'CANCELLED' })), true);
  assert.equal(isFinished(task({ status: 'IN_PROGRESS' })), false);
  assert.equal(taskDate(task({ status: 'COMPLETED', schedule_date: '2026-11-20' })), '2026-11-20');
});

test('all-day and undated tasks do not show a fabricated midnight time', () => {
  assert.equal(taskTime(task({ all_day: true })), 'Kapan saja');
  assert.equal(taskTime(task({ deadline: null })), 'Kapan saja');
  assert.match(taskTime(task({ all_day: false })), /^\d{2}\.\d{2}$|^\d{2}:\d{2}$/);
});
