import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { DeviceLock, PinBlockedError, validPin, type LockDependencies } from '../src/utils/device-lock.ts';

function fixture() {
  let storage: string | null = null;
  let now = 100_000;
  let biometricSuccess = true;
  let authentications = 0;
  let salts = 0;
  const dependencies: LockDependencies = {
    read: async () => storage,
    write: async (value) => { storage = value; },
    digest: async (value) => createHash('sha256').update(value).digest('hex'),
    random: async () => (++salts).toString(16).padStart(64, '0'),
    now: () => now,
    authenticate: async () => { authentications++; return biometricSuccess; },
  };
  return {
    dependencies,
    lock: new DeviceLock(dependencies),
    stored: () => storage,
    corrupt: (value: string) => { storage = value; },
    advance: (milliseconds: number) => { now += milliseconds; },
    biometricResult: (success: boolean) => { biometricSuccess = success; },
    authentications: () => authentications,
  };
}

test('PIN setup persists a salted digest and can unlock after restarting', async () => {
  const context = fixture();
  assert.equal(await context.lock.status(), null);
  await context.lock.configurePin('482916');
  assert.equal(context.stored()!.includes('482916'), false);
  const restarted = new DeviceLock(context.dependencies);
  assert.equal((await restarted.status())?.biometric, false);
  assert.equal(await restarted.verifyPin('482916'), true);
  assert.equal(await restarted.verifyPin('482917'), false);
});

test('PIN accepts exactly six digits and invalid input does not create a lock', async () => {
  const { lock } = fixture();
  for (const value of ['12345', '1234567', '12x456', '', ' 123456']) {
    assert.equal(validPin(value), false);
    await assert.rejects(lock.configurePin(value), /6 digit/);
  }
  assert.equal(validPin('012345'), true);
  assert.equal(await lock.status(), null);
});

test('five failed attempts persist a cooldown across restarts and cannot be bypassed by a correct PIN', async () => {
  const context = fixture();
  await context.lock.configurePin('482916');
  for (let index = 0; index < 5; index++) assert.equal(await context.lock.verifyPin('000000'), false);
  assert.equal((await context.lock.status())?.blockedUntil, 160_000);
  const restarted = new DeviceLock(context.dependencies);
  await assert.rejects(restarted.verifyPin('482916'), PinBlockedError);
  context.advance(60_000);
  assert.equal(await restarted.verifyPin('482916'), true);
  assert.equal((await restarted.status())?.attempts, 0);
  assert.equal((await restarted.status())?.blockedUntil, 0);
});

test('repeated wrong PINs increase the cooldown instead of resetting the attempt counter', async () => {
  const context = fixture();
  await context.lock.configurePin('482916');
  for (let index = 0; index < 5; index++) await context.lock.verifyPin('000000');
  context.advance(60_000);
  for (let index = 0; index < 5; index++) await context.lock.verifyPin('000000');
  assert.equal((await context.lock.status())?.blockedUntil, 280_000);
});

test('changing an existing PIN requires the old PIN and invalidates the previous PIN', async () => {
  const { lock } = fixture();
  await lock.configurePin('482916');
  const original = await lock.status();
  await assert.rejects(lock.configurePin('913827'), /PIN lama/);
  await assert.rejects(lock.configurePin('913827', '000000'), /PIN lama/);
  await lock.configurePin('913827', '482916');
  assert.notEqual((await lock.status())?.salt, original?.salt);
  assert.equal(await lock.verifyPin('482916'), false);
  assert.equal(await lock.verifyPin('913827'), true);
});

test('biometrics require opt in and successful OS authentication, with cancellation preserving the lock', async () => {
  const context = fixture();
  await context.lock.configurePin('482916');
  assert.equal(await context.lock.verifyBiometric(), false);
  assert.equal(context.authentications(), 0);
  context.biometricResult(false);
  assert.equal(await context.lock.setBiometric(true), false);
  assert.equal((await context.lock.status())?.biometric, false);
  context.biometricResult(true);
  assert.equal(await context.lock.setBiometric(true), true);
  context.biometricResult(false);
  assert.equal(await context.lock.verifyBiometric(), false);
  context.biometricResult(true);
  assert.equal(await context.lock.verifyBiometric(), true);
  await context.lock.setBiometric(false);
  assert.equal(await context.lock.verifyBiometric(), false);
});

test('account lock records remain independent', async () => {
  const first = fixture();
  const second = fixture();
  await first.lock.configurePin('482916');
  assert.equal(await second.lock.status(), null);
  await second.lock.configurePin('913827');
  assert.equal(await second.lock.verifyPin('482916'), false);
  assert.equal(await first.lock.verifyPin('482916'), true);
});

test('corrupt records fail closed and cannot be replaced without account reauthentication', async () => {
  const context = fixture();
  for (const raw of ['invalid JSON', '{}', JSON.stringify({ version: 1, salt: 'bad', digest: 'bad', attempts: -1 })]) {
    context.corrupt(raw);
    await assert.rejects(context.lock.status());
    await assert.rejects(context.lock.configurePin('482916'));
    await assert.rejects(context.lock.verifyBiometric());
  }
});

test('failed persistence cannot unlock even with the correct PIN', async () => {
  const context = fixture();
  await context.lock.configurePin('482916');
  context.dependencies.write = async () => { throw new Error('Secure storage unavailable'); };
  await assert.rejects(context.lock.verifyPin('482916'), /Secure storage unavailable/);
});

test('parallel verification cannot overwrite the persisted attempt counter', async () => {
  const context = fixture();
  await context.lock.configurePin('482916');
  const first = context.lock.verifyPin('000000');
  await assert.rejects(context.lock.verifyPin('000000'), /masih berjalan/);
  assert.equal(await first, false);
  assert.equal((await context.lock.status())?.attempts, 1);
});
