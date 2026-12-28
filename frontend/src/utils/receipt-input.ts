import type { ReceiptDetails } from '../types/api';

export type ReceiptForm = { merchant: string; transaction_date: string; items: { name: string; quantity: string; unit_price: string; total: string }[]; tax: string; service_fee: string; discount: string; rounding: string; total: string };

export function receiptForm(details: ReceiptDetails): ReceiptForm {
  return { merchant: details.merchant, transaction_date: details.transaction_date,
    items: details.items.map((item) => ({ name: item.name, quantity: String(item.quantity), unit_price: String(item.unit_price), total: String(item.total) })),
    tax: String(details.tax), service_fee: String(details.service_fee), discount: String(details.discount), rounding: String(details.rounding), total: String(details.total) };
}

const cents = (value: string) => Math.round(Number(value) * 100);
export function receiptTotal(form: ReceiptForm): number {
  return (form.items.reduce((sum, item) => sum + cents(item.total), 0) + cents(form.tax) + cents(form.service_fee) - cents(form.discount) + cents(form.rounding)) / 100;
}

export function validReceipt(form: ReceiptForm): boolean {
  const amount = (value: string, signed = false) => /^-?\d+(\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value)) && (signed || Number(value) >= 0);
  return !!form.merchant.trim() && form.merchant.length <= 255 && /^\d{4}-\d{2}-\d{2}$/.test(form.transaction_date)
    && form.items.length > 0 && form.items.length <= 100 && form.items.every((item) => !!item.name.trim() && item.name.length <= 255
      && /^\d+(\.\d{1,3})?$/.test(item.quantity) && Number(item.quantity) > 0 && Number(item.quantity) <= 1000000
      && amount(item.unit_price) && amount(item.total))
    && [form.tax, form.service_fee, form.discount, form.total].every((value) => amount(value))
    && amount(form.rounding, true) && Math.abs(Number(form.rounding)) <= 100000 && Number(form.total) > 0
    && cents(String(receiptTotal(form))) === cents(form.total);
}

export function receiptPayload(form: ReceiptForm, category: string) {
  return { ...form, category, merchant: form.merchant.trim(),
    items: form.items.map((item) => ({ name: item.name.trim(), quantity: Number(item.quantity), unit_price: Number(item.unit_price), total: Number(item.total) })),
    tax: Number(form.tax), service_fee: Number(form.service_fee), discount: Number(form.discount), rounding: Number(form.rounding), total: Number(form.total) };
}
