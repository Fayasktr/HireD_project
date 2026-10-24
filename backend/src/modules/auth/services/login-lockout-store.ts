/**
 * In-memory login lockout store (US-001 anti-brute-force).
 * Extracted from auth repository so Prisma persistence stays SRP-pure.
 */

export interface LockoutStatus {
  locked: boolean;
  retryAfterSeconds: number;
}

export interface ILoginLockoutStore {
  recordFailedAttempt(identifier: string): Promise<number>;
  getFailedAttempts(identifier: string): Promise<number>;
  isLocked(identifier: string): Promise<LockoutStatus>;
  resetFailedAttempts(identifier: string): Promise<void>;
}

interface LockoutEntry {
  attempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

export class InMemoryLoginLockoutStore implements ILoginLockoutStore {
  private readonly lockoutStore = new Map<string, LockoutEntry>();
  private readonly maxFailedAttempts = 5;
  private readonly lockoutDurationMs = 15 * 60 * 1000; // 15 minutes

  public async recordFailedAttempt(identifier: string): Promise<number> {
    const key = identifier.toLowerCase().trim();
    const now = Date.now();
    const entry = this.lockoutStore.get(key);

    if (!entry || now - entry.lastAttemptAt > this.lockoutDurationMs) {
      this.lockoutStore.set(key, { attempts: 1, lockedUntil: null, lastAttemptAt: now });
      return 1;
    }

    entry.attempts += 1;
    entry.lastAttemptAt = now;

    if (entry.attempts >= this.maxFailedAttempts) {
      entry.lockedUntil = now + this.lockoutDurationMs;
    }

    return entry.attempts;
  }

  public async getFailedAttempts(identifier: string): Promise<number> {
    const key = identifier.toLowerCase().trim();
    const entry = this.lockoutStore.get(key);
    return entry ? entry.attempts : 0;
  }

  public async isLocked(identifier: string): Promise<LockoutStatus> {
    const key = identifier.toLowerCase().trim();
    const entry = this.lockoutStore.get(key);

    if (!entry || !entry.lockedUntil) {
      return { locked: false, retryAfterSeconds: 0 };
    }

    const now = Date.now();
    if (now >= entry.lockedUntil) {
      this.lockoutStore.delete(key);
      return { locked: false, retryAfterSeconds: 0 };
    }

    const remainingSec = Math.ceil((entry.lockedUntil - now) / 1000);
    return { locked: true, retryAfterSeconds: remainingSec };
  }

  public async resetFailedAttempts(identifier: string): Promise<void> {
    const key = identifier.toLowerCase().trim();
    this.lockoutStore.delete(key);
  }
}
