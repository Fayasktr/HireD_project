/**
 * Storage Abstraction conforming to Dependency Inversion Principle (DIP).
 * Decouples storage consumers from direct window.localStorage and window.sessionStorage access,
 * enabling in-memory storage during tests and SSR.
 */

export interface IStorageProvider {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export class BrowserLocalStorageProvider implements IStorageProvider {
  getItem(key: string): string | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Safe fallback
    }
  }

  removeItem(key: string): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Safe fallback
    }
  }

  clear(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.clear();
    } catch {
      // Safe fallback
    }
  }
}

export class BrowserSessionStorageProvider implements IStorageProvider {
  getItem(key: string): string | null {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Safe fallback
    }
  }

  removeItem(key: string): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Safe fallback
    }
  }

  clear(): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.clear();
    } catch {
      // Safe fallback
    }
  }
}

export class MemoryStorageProvider implements IStorageProvider {
  private memory = new Map<string, string>();

  getItem(key: string): string | null {
    return this.memory.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.memory.set(key, value);
  }

  removeItem(key: string): void {
    this.memory.delete(key);
  }

  clear(): void {
    this.memory.clear();
  }
}

// Default storage provider instances (can be swapped in tests or SSR)
export const defaultStorageProvider: IStorageProvider =
  typeof window !== 'undefined' && window.localStorage
    ? new BrowserLocalStorageProvider()
    : new MemoryStorageProvider();

export const defaultSessionStorageProvider: IStorageProvider =
  typeof window !== 'undefined' && window.sessionStorage
    ? new BrowserSessionStorageProvider()
    : new MemoryStorageProvider();
