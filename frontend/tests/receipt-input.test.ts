import assert from 'node:assert/strict';
import test from 'node:test';
import { receiptForm, receiptPayload, receiptTotal, validReceipt } from '../src/utils/receipt-input.ts';

const example = () => receiptForm({ merchant: 'Toko NARA', transaction_date: '2026-11-23',
  items: [{ name: 'Beras', quantity: 2, unit_price: 15000, total: 30000 }, { name: 'Susu', quantity: 1, unit_price: 12500, total: 12500 }],
  tax: 1000, service_fee: 500, discount: 2000, rounding: 0, total: 42000 });

test('receipt items, taxes, fees and discounts reconcile to one transaction amount', () => {
  const form = example();
  assert.equal(receiptTotal(form), 42000);
  assert.equal(validReceipt(form), true);
  const payload = receiptPayload(form, 'Belanja');
  assert.equal(payload.total, 42000);
  assert.equal(payload.items.length, 2);
  assert.equal(payload.items[0].quantity, 2);
  assert.equal(payload.category, 'Belanja');
});

test('editing a receipt amount requires reconciling the grand total', () => {
  const form = example();
  form.items[0].total = '35000';
  assert.equal(validReceipt(form), false);
  form.total = String(receiptTotal(form));
  assert.equal(validReceipt(form), true);
  assert.equal(receiptPayload(form, 'Belanja').total, 47000);
});

test('fractional money uses cents without floating point total errors', () => {
  const form = example();
  form.items = [{ name: 'Item', quantity: '1', unit_price: '0.1', total: '0.1' }, { name: 'Item 2', quantity: '1', unit_price: '0.2', total: '0.2' }];
  form.tax = form.service_fee = form.discount = form.rounding = '0';
  form.total = '0.30';
  assert.equal(receiptTotal(form), 0.3);
  assert.equal(validReceipt(form), true);
});

test('empty items, incomplete prices and invalid quantities cannot be confirmed', () => {
  const form = example();
  form.items[0].quantity = '0'; assert.equal(validReceipt(form), false);
  form.items[0].quantity = '1'; form.items[0].total = '1.'; assert.equal(validReceipt(form), false);
  form.items = []; assert.equal(validReceipt(form), false);
});
