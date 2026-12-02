import { env } from '@/config/env.config.js';
import { Coordinates } from '@/shared/utils/distance.util.js';
import { GoogleRoutesProvider } from './google-routes.provider.js';
import {
  HaversineRouteDistanceProvider,
  IRouteDistanceProvider,
  RouteOption,
} from './route-distance.provider.js';

const DEFAULT_TTL_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 500;

interface CacheEntry {
  routes: RouteOption[];
  expiresAt: number;
}

export interface CachedRouteDistanceProviderOptions {
  ttlMs?: number;
  maxEntries?: number;
  now?: () => number;
  shouldCache?: (routes: RouteOption[]) => boolean;
}

function formatCoord(value: number): string {
  const fixed = value.toFixed(4);
  return fixed === '-0.0000' ? '0.0000' : fixed;
}

export function buildRouteCacheKey(origin: Coordinates, destination: Coordinates): string {
  return `${formatCoord(origin.latitude)},${formatCoord(origin.longitude)}->${formatCoord(destination.latitude)},${formatCoord(destination.longitude)}`;
}

// in-memory TTL cache wrapping an IRouteDistanceProvider
export class CachedRouteDistanceProvider implements IRouteDistanceProvider {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private readonly shouldCache: (routes: RouteOption[]) => boolean;

  constructor(
    private readonly inner: IRouteDistanceProvider,
    options: CachedRouteDistanceProviderOptions = {},
  ) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.now = options.now ?? (() => Date.now());
    this.shouldCache = options.shouldCache ?? ((routes) => routes.length > 0);
  }

  async getAlternativeRoutes(origin: Coordinates, destination: Coordinates): Promise<RouteOption[]> {
    const key = buildRouteCacheKey(origin, destination);
    const currentTime = this.now();
    const cached = this.cache.get(key);

    if (cached) {
      if (cached.expiresAt > currentTime) {
        this.cache.delete(key);
        this.cache.set(key, cached);
        return cached.routes.map((route) => ({ ...route }));
      }
      this.cache.delete(key);
    }

    const routes = await this.inner.getAlternativeRoutes(origin, destination);

    if (this.ttlMs > 0 && this.maxEntries > 0 && routes.length > 0 && this.shouldCache(routes)) {
      while (this.cache.size >= this.maxEntries) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey === undefined) break;
        this.cache.delete(oldestKey);
      }
      this.cache.set(key, {
        routes: routes.map((route) => ({ ...route })),
        expiresAt: currentTime + this.ttlMs,
      });
    }

    return routes;
  }

  get size(): number {
    return this.cache.size;
  }

  clear(): void {
    this.cache.clear();
  }
}

export function createDefaultRouteDistanceProvider(): IRouteDistanceProvider {
  const apiKey = (env.MAP_API ?? env.GOOGLE_MAPS_API_KEY)?.trim();
  if (!apiKey) {
    return new HaversineRouteDistanceProvider();
  }

  // skip caching fallback estimates so transient API failures self-heal on retry
  const fallbackRoutes = new WeakSet<RouteOption[]>();
  const baseFallback = new HaversineRouteDistanceProvider();
  const trackedFallback: IRouteDistanceProvider = {
    async getAlternativeRoutes(origin, destination) {
      const routes = await baseFallback.getAlternativeRoutes(origin, destination);
      fallbackRoutes.add(routes);
      return routes;
    },
  };

  const googleProvider = new GoogleRoutesProvider({
    apiKey,
    fallback: trackedFallback,
  });

  return new CachedRouteDistanceProvider(googleProvider, {
    shouldCache: (routes) => routes.length > 0 && !fallbackRoutes.has(routes),
  });
}

let sharedProvider: IRouteDistanceProvider | null = null;

export function getSharedRouteDistanceProvider(): IRouteDistanceProvider {
  if (!sharedProvider) {
    sharedProvider = createDefaultRouteDistanceProvider();
  }
  return sharedProvider;
}
