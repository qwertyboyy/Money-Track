import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMoneyInput, parseMoneyInput } from '../src/utils/money-input.ts';

test('rupiah inputs separate hundreds, thousands, and millions without changing the API amount', () => {
  for (const [raw, display] of [['', ''], ['100', '100'], ['1000', '1.000'], ['1250000', '1.250.000'], ['999999999999', '999.999.999.999']]) {
    assert.equal(formatMoneyInput(raw), display);
    assert.equal(parseMoneyInput(display), raw);
  }
});

test('typing, pasting, and deleting formatted amounts retain the intended number', () => {
  assert.equal(parseMoneyInput('1.0000'), '10000');
  assert.equal(parseMoneyInput('1.00'), '100');
  assert.equal(parseMoneyInput('Rp 1.250.000'), '1250000');
  assert.equal(parseMoneyInput('00025000'), '25000');
  assert.equal(parseMoneyInput('abc'), '');
});

test('decimal amounts use a comma in the input and a decimal point in the API value', () => {
  assert.equal(formatMoneyInput('1250000.50'), '1.250.000,50');
  assert.equal(parseMoneyInput('1.250.000,50'), '1250000.50');
  assert.equal(parseMoneyInput('1.250,999'), '1250.99');
  assert.equal(parseMoneyInput(',5'), '0.5');
  assert.equal(parseMoneyInput('1,'), '1.');
});

test('negative opening balances remain signed and other amounts reject the sign', () => {
  assert.equal(formatMoneyInput('-1250000.50'), '-1.250.000,50');
  assert.equal(parseMoneyInput('-1.250.000,50', true), '-1250000.50');
  assert.equal(parseMoneyInput('-1.250.000,50'), '1250000.50');
  assert.equal(parseMoneyInput('-', true), '-');
});
