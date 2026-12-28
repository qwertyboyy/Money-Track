export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]> | null;
};

export type User = { id: number; name: string; email: string; avatar_url?: string | null };
export type AuthData = { user: User; token: string };
export type Transaction = { id: number; type: 'income' | 'expense'; amount: number; category: string; description: string | null; transaction_date: string; receipt?: ReceiptDetails | null };
export type Debt = { id: number; person_name: string; type: 'debt' | 'receivable'; amount: number; description: string | null; due_date: string | null; status: 'pending' | 'paid' | 'overdue'; paid_amount?: number; remaining_amount?: number; payments?: { id: number; amount: number; payment_date: string; transaction_id: number | null }[] };
export type Task = { id: number; title: string; description: string | null; priority: 'low' | 'medium' | 'high'; status: 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'; progress: number; deadline: string | null; completed_at: string | null; is_overdue: boolean; schedule_date?: string | null; all_day?: boolean; remind_at?: string | null; reminder_enabled?: boolean | null; recurring_schedule_id?: number | null };
export type Category = { id: number; type: 'income' | 'expense'; name: string };
export type Paginated<T> = { items: T[]; meta: { current_page: number; last_page: number; per_page: number; total: number } };
export type FinancialSummary = { period: { from: string; to: string }; income: number; expense: number; balance: number; debt: number; receivable: number; opening_balance: number; cash_balance: number; upcoming_obligations: number; available_balance: number; available_until: string; next_income_date: string | null; obligation_details: { bills?: number; debts: number; recurring_expenses: number; future_expenses: number } };

export type AiAction = {
  name: 'create_transaction' | 'create_debt' | 'create_task';
  data: Record<string, string | number | null>;
  status: 'pending' | 'confirmed' | 'cancelled';
  result: { id: number } | null;
};
export type AiMessage = { id: number; role: 'user' | 'assistant'; content: string; action: AiAction | null; created_at: string };
export type AiChatData = { conversation_id: number; message: AiMessage };

export type Frequency = 'none' | 'daily' | 'weekly' | 'monthly';
export type RecurringSchedule = { id: number; kind: 'task' | 'transaction'; frequency: Exclude<Frequency, 'none'>; payload: { title?: string; description?: string; category?: string; amount?: number; type?: string }; next_date: string; end_date: string | null; active: boolean };

export type BillFrequency = 'weekly' | 'monthly' | 'yearly';
export type BillPayment = { id: number; due_date: string; payment_date: string; amount: number; transaction_id: number | null };
export type Bill = { id: number; name: string; amount: number | null; frequency: BillFrequency; start_date: string; reminder_time: string; timezone: string; reminder_enabled: boolean; active: boolean; notes: string | null; due_dates: string[]; upcoming_dates: string[]; reminders: { date: string; at: string }[]; payments: BillPayment[] };


export type AiCredits = { plan: 'free' | 'pro'; unlimited: boolean; purchase_required: boolean; access_required: boolean; weekly_limit: number; used: number; bonus: number; remaining: number | null; resets_at: string; timezone: string; ads_enabled: boolean; reward_credits: number };
export type BillingStatus = { credits: AiCredits; billing: { available: boolean; platform: string; products: string[]; account_id: string; package: string; subscription: { product_id: string; state: string; expires_at: string | null } | null } };
export type ReceiptItem = { name: string; quantity: number; unit_price: number; total: number };
export type ReceiptDetails = { merchant: string; transaction_date: string; items: ReceiptItem[]; tax: number; service_fee: number; discount: number; rounding: number; total: number; warnings?: string[]; subtotal?: number; receipt_id?: number };
export type ReceiptDraft = { id: number; extracted: ReceiptDetails; transaction_id: number | null };
