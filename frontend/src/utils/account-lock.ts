import { DeviceLock, PinBlockedError, validPin } from './device-lock.ts';

export type AccountPinStatus = {
  configured: boolean;
  version: number;
  verified: boolean;
  retry_after: number;
  reset_available: boolean;
  accepted: boolean | null;
};

export type LockStatus = { biometric: boolean; blockedUntil: number; resetAvailable?: boolean; needsMigration?: boolean };
export type AppLock = {
  status: () => Promise<LockStatus | null>;
  configurePin: (pin: string, oldPin?: string) => Promise<void>;
  verifyPin: (pin: string) => Promise<boolean>;
  verifyBiometric: () => Promise<boolean>;
  setBiometric: (enabled: boolean) => Promise<boolean>;
  resetPin?: (pin: string) => Promise<void>;
};

export type AccountLockDependencies = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  legacy: DeviceLock;
  account: {
    status: () => Promise<AccountPinStatus>;
    verify: (pin: string) => Promise<AccountPinStatus>;
    configure: (pin: string, currentPin?: string) => Promise<AccountPinStatus>;
    reset: (pin: string) => Promise<AccountPinStatus>;
  };
  authenticate: () => Promise<boolean>;
  now: () => number;
};

type DevicePreferences = { version: 2; pinVersion: number; biometric: boolean };

/** The account owns the PIN. This device keeps only biometric preferences after migration. */
export class AccountLock implements AppLock {
  private busy = false;
  private readonly dependencies: AccountLockDependencies;

  constructor(dependencies: AccountLockDependencies) { this.dependencies = dependencies; }

  private async preferences(): Promise<DevicePreferences | null> {
    const raw = await this.dependencies.read();
    if (raw === null) return null;
    try {
      const value = JSON.parse(raw) as Partial<DevicePreferences>;
      return value.version === 2 && Number.isSafeInteger(value.pinVersion) && value.pinVersion! > 0
        && typeof value.biometric === 'boolean' ? value as DevicePreferences : null;
    } catch { return null; }
  }

  private async legacyExists(): Promise<boolean> {
    const raw = await this.dependencies.read();
    if (raw === null) return false;
    try { if (JSON.parse(raw)?.version !== 1) return false; } catch { return false; }
    return !!await this.dependencies.legacy.status();
  }

  private save(status: AccountPinStatus, biometric = false): Promise<void> {
    return this.dependencies.write(JSON.stringify({ version: 2, pinVersion: status.version, biometric } satisfies DevicePreferences));
  }

  private checkBlocked(status: AccountPinStatus): void {
    if (status.retry_after > 0) throw new PinBlockedError(this.dependencies.now() + status.retry_after * 1000);
  }

  private async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (this.busy) throw new Error('Pemeriksaan sebelumnya masih berjalan.');
    this.busy = true;
    try { return await operation(); } finally { this.busy = false; }
  }

  async status(): Promise<LockStatus | null> {
    const account = await this.dependencies.account.status();
    if (account.configured) {
      const local = await this.preferences();
      return {
        biometric: account.verified && local?.pinVersion === account.version && local.biometric,
        blockedUntil: account.retry_after ? this.dependencies.now() + account.retry_after * 1000 : 0,
        resetAvailable: account.reset_available,
      };
    }
    if (!await this.legacyExists()) return null;
    const legacy = await this.dependencies.legacy.status();
    return { biometric: false, blockedUntil: legacy?.blockedUntil ?? 0, needsMigration: true, resetAvailable: account.reset_available };
  }

  verifyPin(pin: string): Promise<boolean> {
    return this.exclusive(async () => {
      if (!validPin(pin)) throw new Error('Masukkan PIN 6 digit.');
      let result = await this.dependencies.account.status();
      if (!result.configured) {
        if (!await this.legacyExists()) throw new Error('Buat PIN akun terlebih dahulu.');
        if (!await this.dependencies.legacy.verifyPin(pin)) return false;
        result = await this.dependencies.account.configure(pin);
      } else {
        result = await this.dependencies.account.verify(pin);
      }
      this.checkBlocked(result);
      if (result.accepted !== true || !result.verified) return false;
      const local = await this.preferences();
      await this.save(result, local?.pinVersion === result.version && local.biometric);
      return true;
    });
  }

  configurePin(pin: string, oldPin?: string): Promise<void> {
    return this.exclusive(async () => {
      if (!validPin(pin)) throw new Error('Gunakan PIN 6 digit.');
      const account = await this.dependencies.account.status();
      if (!account.configured && await this.legacyExists()) {
        if (!oldPin || !await this.dependencies.legacy.verifyPin(oldPin)) throw new Error('PIN lama tidak sesuai.');
      }
      const result = await this.dependencies.account.configure(pin, oldPin);
      this.checkBlocked(result);
      if (result.accepted !== true || !result.verified) throw new Error('PIN lama tidak sesuai.');
      await this.save(result);
    });
  }

  resetPin(pin: string): Promise<void> {
    return this.exclusive(async () => {
      if (!validPin(pin)) throw new Error('Gunakan PIN 6 digit.');
      const result = await this.dependencies.account.reset(pin);
      if (result.accepted !== true || !result.verified) throw new Error('PIN belum dapat diganti. Login ulang terlebih dahulu.');
      await this.save(result);
    });
  }

  setBiometric(enabled: boolean): Promise<boolean> {
    return this.exclusive(async () => {
      const account = await this.dependencies.account.status();
      if (!account.configured || !account.verified) throw new Error('Buka aplikasi dengan PIN akun terlebih dahulu.');
      if (enabled && !await this.dependencies.authenticate()) return false;
      await this.save(account, enabled);
      return true;
    });
  }

  verifyBiometric(): Promise<boolean> {
    return this.exclusive(async () => {
      const account = await this.dependencies.account.status();
      const local = await this.preferences();
      if (!account.configured || !account.verified || local?.pinVersion !== account.version || !local.biometric) return false;
      if (!await this.dependencies.authenticate()) return false;
      const current = await this.dependencies.account.status();
      return current.verified && current.version === account.version;
    });
  }
}
