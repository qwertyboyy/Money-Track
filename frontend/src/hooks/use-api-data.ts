import { useQuery } from '@tanstack/react-query';

import { api } from '@/services/api';
import type { ApiResponse, Category, Debt, FinancialSummary, Paginated, Task, Transaction, RecurringSchedule, Bill } from '@/types/api';

export async function getData<T>(url: string): Promise<T> {
  const { data } = await api.get<ApiResponse<T>>(url);
  return data.data;
}

export async function getAllPages<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let last = 1;
  do {
    const separator = path.includes('?') ? '&' : '?';
    const { data } = await api.get<ApiResponse<Paginated<T>>>(`${path}${separator}per_page=100&page=${page}`, { signal });
    items.push(...data.data.items);
    last = data.data.meta.last_page;
    page++;
  } while (page <= last);
  return items;
}

export function useRecurringSchedules() {
  return useQuery({ queryKey: ['recurring-schedules'], queryFn: () => getData<RecurringSchedule[]>('/recurring-schedules') });
}

export function useFinancialSummary() {
  return useQuery({ queryKey: ['financial-summary'], queryFn: () => getData<FinancialSummary>('/financial/summary') });
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => getData<Record<'income' | 'expense', Category[]>>('/financial/categories') });
}

export function useTransactions() {
  return useQuery({ queryKey: ['transactions'], queryFn: () => getData<Paginated<Transaction>>('/transactions?per_page=50') });
}

export function useDebts() {
  return useQuery({ queryKey: ['debts'], queryFn: async () => { const items = await getAllPages<Debt>('/debts'); return { items, meta: { current_page: 1, last_page: 1, per_page: items.length, total: items.length } }; } });
}

export function useTasks(view: 'all' | 'today' | 'overdue' = 'all') {
  const endpoint = `/tasks/${view}`;
  return useQuery({
    queryKey: ['tasks', view],
    queryFn: async () => {
      const data = view === 'all' ? await getAllPages<Task>('/tasks') : await getData<Paginated<Task> | Task[]>(endpoint);
      return Array.isArray(data) ? data : data.items;
    },
  });
}

export function useBills(month?: string) {
  return useQuery({ queryKey: ['bills', month ?? 'current'], queryFn: ({ signal }) => getAllPages<Bill>('/bills' + (month ? '?month=' + month : ''), signal) });
}
