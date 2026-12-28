import { create } from 'zustand';
import { biometricAvailable, deviceLock } from '@/services/device-lock';
import { createLockState } from '@/utils/lock-state';

export const useLockStore = create(createLockState({ deviceLock, biometricAvailable }));
