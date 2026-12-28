export const PIN_LENGTH = 6;

export type LockRecord = {
  version: 1;
  salt: string;
  digest: string;
  attempts: number;
  blockedUntil: number;
  biometric: boolean;
};

export type LockDependencies = {
  read: () => Promise<string | null>;
  write: (value: string) => Promise<void>;
  random: () => Promise<string>;
  digest: (value: string) => Promise<string>;
  authenticate: () => Promise<boolean>;
  now: () => number;
};

export class PinBlockedError extends Error {
  readonly until: number;

  constructor(until: number) {
    super('Terlalu banyak PIN salah. Tunggu sebentar sebelum mencoba lagi.');
    this.until = until;
  }
}

export function validPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

function equalDigest(first: string, second: string): boolean {
  if (first.length !== second.length) return false;
  let difference = 0;
  for (let index = 0; index < first.length; index++) difference |= first.charCodeAt(index) ^ second.charCodeAt(index);
  return difference === 0;
}

export class DeviceLock {
  private busy = false;
  private readonly dependencies: LockDependencies;

  constructor(dependencies: LockDependencies) { this.dependencies = dependencies; }

  async status(): Promise<LockRecord | null> {
    const raw = await this.dependencies.read();
    if (raw === null) return null;
    const value = JSON.parse(raw) as Partial<LockRecord>;
    if (value?.version !== 1 || typeof value.salt !== 'string' || !/^[a-f0-9]{64}$/.test(value.salt)
      || typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest)
      || !Number.isSafeInteger(value.attempts) || value.attempts! < 0
      || !Number.isSafeInteger(value.blockedUntil) || value.blockedUntil! < 0 || typeof value.biometric !== 'boolean') {
      throw new Error('Data PIN di HP ini tidak dapat dibaca. Login ulang untuk membuat PIN baru.');
    }
    return value as LockRecord;
  }

  private async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (this.busy) throw new Error('Pemeriksaan sebelumnya masih berjalan.');
    this.busy = true;
    try { return await operation(); } finally { this.busy = false; }
  }

  private save(record: LockRecord): Promise<void> {
    return this.dependencies.write(JSON.stringify(record));
  }

  private async check(record: LockRecord, pin: string): Promise<boolean> {
    if (!validPin(pin)) throw new Error('Masukkan PIN 6 digit.');
    if (record.blockedUntil > this.dependencies.now()) throw new PinBlockedError(record.blockedUntil);
    const attempts = record.attempts + 1;
    const pause = attempts % 5 === 0 ? Math.min(900_000, 60_000 * 2 ** Math.min(4, attempts / 5 - 1)) : 0;
    await this.save({ ...record, attempts, blockedUntil: pause ? this.dependencies.now() + pause : 0 });
    const digest = await this.dependencies.digest(`nara-pin-v1:${record.salt}:${pin}`);
    if (!equalDigest(record.digest, digest)) return false;
    await this.save({ ...record, attempts: 0, blockedUntil: 0 });
    return true;
  }

  verifyPin(pin: string): Promise<boolean> {
    return this.exclusive(async () => {
      const record = await this.status();
      if (!record) throw new Error('Buat PIN terlebih dahulu.');
      return this.check(record, pin);
    });
  }

  configurePin(pin: string, oldPin?: string): Promise<void> {
    return this.exclusive(async () => {
      if (!validPin(pin)) throw new Error('Gunakan PIN 6 digit.');
      const record = await this.status();
      if (record && (!oldPin || !await this.check(record, oldPin))) throw new Error('PIN lama tidak sesuai.');
      const salt = await this.dependencies.random();
      const digest = await this.dependencies.digest(`nara-pin-v1:${salt}:${pin}`);
      await this.save({ version: 1, salt, digest, attempts: 0, blockedUntil: 0, biometric: record?.biometric ?? false });
    });
  }

  setBiometric(enabled: boolean): Promise<boolean> {
    return this.exclusive(async () => {
      const record = await this.status();
      if (!record) throw new Error('Buat PIN terlebih dahulu.');
      if (enabled && !await this.dependencies.authenticate()) return false;
      await this.save({ ...record, biometric: enabled });
      return true;
    });
  }

  verifyBiometric(): Promise<boolean> {
    return this.exclusive(async () => {
      const record = await this.status();
      if (!record?.biometric || !await this.dependencies.authenticate()) return false;
      await this.save({ ...record, attempts: 0, blockedUntil: 0 });
      return true;
    });
  }
}
