import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Setup Mock for navigator.locks in JSDOM environment
if (typeof navigator !== 'undefined' && !navigator.locks) {
  Object.defineProperty(navigator, 'locks', {
    value: {
      request: async (_name: string, callback: () => Promise<unknown>) => {
        return callback();
      },
    },
    writable: true,
    configurable: true,
  });
}

// In-memory Storage Mock
class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

const mockLocalStorage = new MemoryStorage();
const mockSessionStorage = new MemoryStorage();

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
  writable: true,
  configurable: true,
});

Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
  writable: true,
  configurable: true,
});

beforeEach(() => {
  mockLocalStorage.clear();
  mockSessionStorage.clear();
});

afterEach(() => {
  cleanup();
});

