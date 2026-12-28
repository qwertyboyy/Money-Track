import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { AccountLock, type AccountLockDependencies, type AccountPinStatus } from '../src/utils/account-lock.ts';
import { DeviceLock, PinBlockedError } from '../src/utils/device-lock.ts';
import { createStore } from 'zustand/vanilla';
import { createLockState } from '../src/utils/lock-state.ts';

function fixture(existingPin: string | null = '482916') {
  let storage: string | null = null;
  let accountPin = existingPin;
  let version = existingPin ? 1 : 0;
  let verified = false;
  let biometricSuccess = true;
  let retryAfter = 0;
  let offline = false;
  let resetAvailable = true;
  let verificationPause: Promise<void> | null = null;
  let statusCalls = 0;
  const configured: string[] = [];
  const verifiedPins: string[] = [];
  const read = async () => storage;
  const write = async (value: string) => { storage = value; };
  const authenticate = async () => biometricSuccess;
  const legacy = new DeviceLock({
    read, write, authenticate, now: () => 100_000,
    random: async () => 'a'.repeat(64),
    digest: async (value) => createHash('sha256').update(value).digest('hex'),
  });
  const status = (): AccountPinStatus => {
    if (offline) throw new Error('Tidak dapat terhubung ke server. Coba lagi.');
    return { configured: accountPin !== null, version, verified, retry_after: retryAfter, reset_available: resetAvailable, accepted: null };
  };
  const dependencies: AccountLockDependencies = {
    read, write, legacy, authenticate, now: () => 100_000,
    account: {
      status: async () => { statusCalls++; return status(); },
      verify: async (pin) => {
        if (verificationPause) await verificationPause;
        status();
        verifiedPins.push(pin);
        const accepted = !retryAfter && pin === accountPin;
        if (accepted) verified = true;
        return { ...status(), accepted };
      },
      configure: async (pin, currentPin) => {
        status();
        if (accountPin !== null && currentPin !== accountPin) throw new Error('PIN akun sudah ada. Masukkan PIN lama untuk menggantinya.');
        accountPin = pin; version++; verified = true; configured.push(pin);
        return { ...status(), accepted: true };
      },
      reset: async (pin) => {
        status();
        if (!resetAvailable) throw new Error('Login ulang terlebih dahulu.');
        accountPin = pin; version++; verified = true; resetAvailable = false; retryAfter = 0;
        return { ...status(), accepted: true };
      },
    },
  };
  return {
    dependencies, legacy, configured, verifiedPins,
    lock: new AccountLock(dependencies),
    stored: () => storage,
    clearStorage: () => { storage = null; },
    corrupt: (raw: string) => { storage = raw; },
    loginAgain: () => { verified = false; },
    offline: () => { offline = true; },
    block: () => { retryAfter = 60; },
    biometricResult: (success: boolean) => { biometricSuccess = success; },
    changeOnOtherDevice: () => { accountPin = '913827'; version++; verified = false; },
    pause: (promise: Promise<void>) => { verificationPause = promise; },
    calls: () => statusCalls,
  };
}

test('new installation asks for the existing account PIN and stores no PIN verifier locally', async () => {
  const context = fixture();
  const store = createStore(createLockState({ deviceLock: () => context.lock, biometricAvailable: async () => false }));
  await store.getState().hydrate(1);
  assert.equal(store.getState().configured, true);
  assert.equal(store.getState().locked, true);
  assert.equal(await store.getState().unlockPin('482916'), true);
  assert.equal(store.getState().locked, false);
  assert.deepEqual(context.configured, []);
  assert.deepEqual(JSON.parse(context.stored()!), { version: 2, pinVersion: 1, biometric: false });
});

test('clearing device storage and logging in again preserves the account PIN', async () => {
  const context = fixture(null);
  await context.lock.configurePin('012345');
  context.clearStorage(); context.loginAgain();
  const reinstalled = new AccountLock(context.dependencies);
  assert.ok(await reinstalled.status());
  assert.equal(await reinstalled.verifyPin('012345'), true);
  assert.deepEqual(context.configured, ['012345']);
});

test('existing account PIN wins over an unrelated legacy PIN on this device', async () => {
  const context = fixture();
  await context.legacy.configurePin('913827');
  assert.equal((await context.lock.status())?.needsMigration, undefined);
  assert.equal(await context.lock.verifyPin('913827'), false);
  assert.deepEqual(context.configured, []);
  assert.equal(await context.lock.verifyPin('482916'), true);
  assert.equal(JSON.parse(context.stored()!).version, 2);
});

test('legacy PIN migrates only after the old PIN is correctly entered', async () => {
  const context = fixture(null);
  await context.legacy.configurePin('482916');
  assert.equal((await context.lock.status())?.needsMigration, true);
  assert.equal(await context.lock.verifyPin('000000'), false);
  assert.deepEqual(context.configured, []);
  assert.equal(await context.lock.verifyPin('482916'), true);
  assert.deepEqual(context.configured, ['482916']);
  assert.equal(context.stored()!.includes('digest'), false);
  assert.equal(context.stored()!.includes('salt'), false);
  assert.equal((await context.lock.status())?.needsMigration, undefined);
});

test('legacy biometric preference cannot migrate a PIN without knowing the PIN', async () => {
  const context = fixture(null);
  await context.legacy.configurePin('482916');
  await context.legacy.setBiometric(true);
  assert.equal((await context.lock.status())?.biometric, false);
  assert.equal(await context.lock.verifyBiometric(), false);
  assert.deepEqual(context.configured, []);
});

test('an unavailable server never falls back to a local PIN or creates a replacement PIN', async () => {
  const context = fixture();
  await context.legacy.configurePin('482916');
  context.offline();
  await assert.rejects(context.lock.status(), /server/);
  await assert.rejects(context.lock.verifyPin('482916'), /server/);
  await assert.rejects(context.lock.configurePin('913827'), /server/);
  assert.deepEqual(context.configured, []);
  const store = createStore(createLockState({ deviceLock: () => context.lock, biometricAvailable: async () => false }));
  await store.getState().hydrate(1);
  assert.equal(store.getState().locked, true);
  assert.match(store.getState().error!, /server/);
});

test('invalid PIN format is rejected before a server request', async () => {
  const context = fixture(null);
  await assert.rejects(context.lock.configurePin('12345'), /6 digit/);
  await assert.rejects(context.lock.verifyPin('a23456'), /6 digit/);
  assert.equal(context.calls(), 0);
});

test('corrupted local preferences do not replace the account PIN', async () => {
  const context = fixture();
  context.corrupt('broken JSON');
  assert.equal((await context.lock.status())?.biometric, false);
  await assert.rejects(context.lock.configurePin('913827'), /PIN lama/);
  assert.equal(await context.lock.verifyPin('482916'), true);
});

test('server cooldown updates the lock screen and cannot be cleared by reinstalling', async () => {
  const context = fixture();
  context.block(); context.clearStorage();
  assert.equal((await context.lock.status())?.blockedUntil, 160_000);
  const store = createStore(createLockState({ deviceLock: () => context.lock, biometricAvailable: async () => false }));
  await store.getState().hydrate(1);
  await assert.rejects(store.getState().unlockPin('482916'), PinBlockedError);
  assert.equal(store.getState().blockedUntil, 160_000);
  assert.equal(store.getState().locked, true);
});

test('biometrics need opt in and are unavailable on a fresh login until the account PIN is verified', async () => {
  const context = fixture();
  await assert.rejects(context.lock.setBiometric(true), /PIN akun/);
  await context.lock.verifyPin('482916');
  context.biometricResult(false);
  assert.equal(await context.lock.setBiometric(true), false);
  context.biometricResult(true);
  assert.equal(await context.lock.setBiometric(true), true);
  assert.equal(await context.lock.verifyBiometric(), true);
  context.loginAgain();
  assert.equal((await context.lock.status())?.biometric, false);
  assert.equal(await context.lock.verifyBiometric(), false);
});

test('changing the PIN on another device disables stale biometric preferences', async () => {
  const context = fixture();
  await context.lock.verifyPin('482916');
  await context.lock.setBiometric(true);
  context.changeOnOtherDevice();
  assert.equal(await context.lock.verifyBiometric(), false);
  assert.equal(await context.lock.verifyPin('482916'), false);
  assert.equal(await context.lock.verifyPin('913827'), true);
  assert.equal((await context.lock.status())?.biometric, false);
});

test('reset is explicit and clears biometric preferences', async () => {
  const context = fixture();
  await context.lock.verifyPin('482916');
  await context.lock.setBiometric(true);
  await context.lock.resetPin('913827');
  assert.equal((await context.lock.status())?.resetAvailable, false);
  assert.equal((await context.lock.status())?.biometric, false);
  assert.equal(await context.lock.verifyPin('482916'), false);
  assert.equal(await context.lock.verifyPin('913827'), true);
  assert.deepEqual(context.configured, []);
});

test('failed local persistence cannot report a successful unlock', async () => {
  const context = fixture();
  context.dependencies.write = async () => { throw new Error('Storage unavailable'); };
  await assert.rejects(context.lock.verifyPin('482916'), /Storage unavailable/);
});

test('a concurrent PIN verification is refused while the first request is pending', async () => {
  const context = fixture();
  let resolve!: () => void;
  context.pause(new Promise<void>((done) => { resolve = done; }));
  const first = context.lock.verifyPin('482916');
  await assert.rejects(context.lock.verifyPin('000000'), /masih berjalan/);
  resolve();
  assert.equal(await first, true);
  assert.deepEqual(context.verifiedPins, ['482916']);
});
