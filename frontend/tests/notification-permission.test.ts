import assert from 'node:assert/strict';
import test from 'node:test';
import { notificationsAllowed } from '../src/utils/notification-permission.ts';

test('Android permission must also report notifications enabled in system settings', () => {
  assert.equal(notificationsAllowed({ granted: true, status: 'denied', canAskAgain: false }, 'android'), false);
  assert.equal(notificationsAllowed({ granted: true, status: 'granted', canAskAgain: true }, 'android'), true);
});

test('denied and unanswered permission do not allow scheduling', () => {
  assert.equal(notificationsAllowed({ granted: false, status: 'denied', canAskAgain: false }, 'android'), false);
  assert.equal(notificationsAllowed({ granted: false, status: 'undetermined', canAskAgain: true }, 'android'), false);
});

test('iOS supports authorized, provisional and ephemeral permission', () => {
  for (const status of [2, 3, 4]) {
    assert.equal(notificationsAllowed({ granted: false, status: 'granted', canAskAgain: false, ios: { status } }, 'ios'), true);
  }
});

test('iOS native denied or not determined status takes precedence over the root flag', () => {
  for (const status of [0, 1]) {
    assert.equal(notificationsAllowed({ granted: true, status: 'granted', canAskAgain: false, ios: { status } }, 'ios'), false);
  }
});
