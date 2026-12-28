import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createStore } from 'zustand/vanilla';
import { DeviceLock, type LockDependencies } from '../src/utils/device-lock.ts';
import { createLockState } from '../src/utils/lock-state.ts';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

function fixture() {
  let currentTime = 100_000;
  const records = new Map<number, string>();
  let pauseDigest: Promise<void> | null = null;
  let pauseRead: Promise<void> | null = null;
  let pauseBiometric: Promise<void> | null = null;
  const dependencies = (owner: number): LockDependencies => ({
    read: async () => { if (pauseRead) await pauseRead; return records.get(owner) ?? null; },
    write: async (value) => { records.set(owner, value); },
    random: async () => 'a'.repeat(64),
    digest: async (value) => { if (pauseDigest) await pauseDigest; return createHash('sha256').update(value).digest('hex'); },
    authenticate: async () => { if (pauseBiometric) await pauseBiometric; return true; },
    now: () => 100_000,
  });
  const lock = (owner: number) => new DeviceLock(dependencies(owner));
  const store = createStore(createLockState({ deviceLock: lock, biometricAvailable: async () => true, now: () => currentTime }));
  return {
    lock, store,
    advance: (milliseconds: number) => { currentTime += milliseconds; },
    pauseDigest: (promise: Promise<void> | null) => { pauseDigest = promise; },
    pauseRead: (promise: Promise<void> | null) => { pauseRead = promise; },
    pauseBiometric: (promise: Promise<void> | null) => { pauseBiometric = promise; },
  };
}

test('first login requires PIN setup and a restored session starts locked', async () => {
  const { store } = fixture();
  await store.getState().hydrate(1);
  assert.equal(store.getState().configured, false);
  assert.equal(store.getState().locked, true);
  await store.getState().configurePin('482916');
  assert.equal(store.getState().locked, false);
  await store.getState().hydrate(1);
  assert.equal(store.getState().configured, true);
  assert.equal(store.getState().locked, true);
  assert.equal(await store.getState().unlockPin('000000'), false);
  assert.equal(store.getState().locked, true);
  assert.equal(await store.getState().unlockPin('482916'), true);
  assert.equal(store.getState().locked, false);
});

test('backgrounding during PIN verification invalidates its pending unlock', async () => {
  const context = fixture();
  await context.lock(1).configurePin('482916');
  await context.store.getState().hydrate(1);
  const pending = deferred();
  context.pauseDigest(pending.promise);
  const unlocking = context.store.getState().unlockPin('482916');
  context.store.getState().lock();
  pending.resolve();
  await unlocking;
  assert.equal(context.store.getState().locked, true);
});

test('backgrounding during biometric authentication invalidates its pending unlock', async () => {
  const context = fixture();
  const lock = context.lock(1);
  await lock.configurePin('482916');
  await lock.setBiometric(true);
  await context.store.getState().hydrate(1);
  const pending = deferred();
  context.pauseBiometric(pending.promise);
  const unlocking = context.store.getState().unlockBiometric();
  context.store.getState().lock();
  pending.resolve();
  await unlocking;
  assert.equal(context.store.getState().locked, true);
});

test('PIN saved while backgrounded remains configured and requires unlock', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  const pending = deferred();
  context.pauseDigest(pending.promise);
  const saving = context.store.getState().configurePin('482916');
  context.store.getState().lock();
  pending.resolve();
  await saving;
  assert.equal(context.store.getState().configured, true);
  assert.equal(context.store.getState().locked, true);
});

test('an old account read cannot overwrite the current account lock state', async () => {
  const context = fixture();
  await context.lock(1).configurePin('482916');
  const pending = deferred();
  context.pauseRead(pending.promise);
  const first = context.store.getState().hydrate(1);
  context.pauseRead(null);
  await context.store.getState().hydrate(2);
  pending.resolve();
  await first;
  assert.equal(context.store.getState().owner, 2);
  assert.equal(context.store.getState().configured, false);
  assert.equal(context.store.getState().locked, true);
});

test('PIN change keeps content locked after old PIN verification until the new PIN is saved', async () => {
  const { store } = fixture();
  await store.getState().hydrate(1);
  await store.getState().configurePin('482916');
  store.getState().changePin();
  assert.equal(await store.getState().unlockPin('482916'), true);
  assert.equal(store.getState().locked, true);
  await store.getState().configurePin('913827', '482916');
  assert.equal(store.getState().locked, false);
  store.getState().lock();
  assert.equal(await store.getState().unlockPin('482916'), false);
  assert.equal(await store.getState().unlockPin('913827'), true);
});

test('resetting a session prevents a previous pending unlock from restoring it', async () => {
  const context = fixture();
  await context.lock(1).configurePin('482916');
  await context.store.getState().hydrate(1);
  const pending = deferred();
  context.pauseDigest(pending.promise);
  const unlocking = context.store.getState().unlockPin('482916');
  context.store.getState().reset();
  pending.resolve();
  await unlocking;
  assert.equal(context.store.getState().owner, null);
  assert.equal(context.store.getState().ready, false);
  assert.equal(context.store.getState().locked, true);
});


test('returning from another app within two minutes restores only a previously unlocked session', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  assert.equal(context.store.getState().locked, true);
  context.advance(120_000);
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, false);
});

test('more than two minutes in the background requires PIN again', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  context.advance(120_001);
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, true);
  assert.equal(await context.store.getState().unlockPin('482916'), true);
});

test('the two-minute grace period is measured from the first background event', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  context.advance(90_000);
  context.store.getState().suspend();
  context.advance(30_001);
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, true);
});

test('a cold start requires PIN even inside the previous background grace period', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  context.advance(1000);
  await context.store.getState().hydrate(1);
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, true);
});

test('manual lock and account changes revoke a pending quick resume', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  context.store.getState().lock();
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, true);
  await context.store.getState().unlockPin('482916');
  context.store.getState().suspend();
  await context.store.getState().hydrate(2);
  context.store.getState().resume();
  assert.equal(context.store.getState().owner, 2);
  assert.equal(context.store.getState().locked, true);
});

test('unfinished PIN verification cannot become a trusted quick resume', async () => {
  const context = fixture();
  await context.lock(1).configurePin('482916');
  await context.store.getState().hydrate(1);
  const pending = deferred();
  context.pauseDigest(pending.promise);
  const unlocking = context.store.getState().unlockPin('482916');
  context.store.getState().suspend();
  context.advance(1000);
  context.store.getState().resume();
  pending.resolve();
  await unlocking;
  assert.equal(context.store.getState().locked, true);
});

test('a clock moving backwards cannot extend the quick resume window', async () => {
  const context = fixture();
  await context.store.getState().hydrate(1);
  await context.store.getState().configurePin('482916');
  context.store.getState().suspend();
  context.advance(-1000);
  context.store.getState().resume();
  assert.equal(context.store.getState().locked, true);
});
