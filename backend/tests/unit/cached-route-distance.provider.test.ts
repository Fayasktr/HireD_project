import { describe, expect, it, vi } from 'vitest';
import {
  buildRouteCacheKey,
  CachedRouteDistanceProvider,
} from '@/shared/routing/cached-route-distance.provider.js';
import { GoogleRoutesProvider } from '@/shared/routing/google-routes.provider.js';
import {
  HaversineRouteDistanceProvider,
  IRouteDistanceProvider,
  resolvePrimaryRouteMetrics,
  RouteOption,
} from '@/shared/routing/route-distance.provider.js';
import { estimateTransit } from '@/shared/utils/distance.util.js';

const origin = { latitude: 9.93121, longitude: 76.26731 };
const destination = { latitude: 10.15181, longitude: 76.39301 };

describe('CachedRouteDistanceProvider', () => {
  it('caches routes by 4-decimal rounded coordinates and serves clones on hits', async () => {
    const inner: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 28.4, durationMinutes: 52, description: 'NH 544' },
      ]),
    };

    const provider = new CachedRouteDistanceProvider(inner);

    const first = await provider.getAlternativeRoutes(origin, destination);
    expect(first).toEqual([{ distanceKm: 28.4, durationMinutes: 52, description: 'NH 544' }]);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(1);
    expect(provider.size).toBe(1);

    // Mutate returned copy to verify cache isolation
    first[0].distanceKm = 999;

    // Coordinates within 4-decimal rounding hit the same cache entry
    const nearbyOrigin = { latitude: 9.93124, longitude: 76.26734 };
    const nearbyDest = { latitude: 10.15184, longitude: 76.39304 };
    const second = await provider.getAlternativeRoutes(nearbyOrigin, nearbyDest);

    expect(second).toEqual([{ distanceKm: 28.4, durationMinutes: 52, description: 'NH 544' }]);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(1);

    // Coordinates differing at 4th decimal place miss cache
    const shiftedOrigin = { latitude: 9.9313, longitude: 76.2673 };
    await provider.getAlternativeRoutes(shiftedOrigin, destination);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(2);
    expect(provider.size).toBe(2);
  });

  it('expires cached entries after TTL elapses', async () => {
    let clock = 1_000_000;
    const inner: IRouteDistanceProvider = {
      getAlternativeRoutes: vi
        .fn()
        .mockResolvedValueOnce([{ distanceKm: 18.2, durationMinutes: 35 }])
        .mockResolvedValueOnce([{ distanceKm: 19.0, durationMinutes: 40 }]),
    };

    const provider = new CachedRouteDistanceProvider(inner, {
      ttlMs: 15 * 60 * 1000,
      now: () => clock,
    });

    const initial = await provider.getAlternativeRoutes(origin, destination);
    expect(initial[0].distanceKm).toBe(18.2);

    clock += 14 * 60 * 1000;
    const stillFresh = await provider.getAlternativeRoutes(origin, destination);
    expect(stillFresh[0].distanceKm).toBe(18.2);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(1);

    clock += 60 * 1000;
    const refreshed = await provider.getAlternativeRoutes(origin, destination);
    expect(refreshed[0].distanceKm).toBe(19.0);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(2);
  });

  it('evicts least-recently-used entries when maxEntries is reached', async () => {
    const inner: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockImplementation(async (orig) => [
        { distanceKm: orig.latitude, durationMinutes: 20 },
      ]),
    };

    const provider = new CachedRouteDistanceProvider(inner, { maxEntries: 2 });

    const p1 = { latitude: 10.0, longitude: 76.0 };
    const p2 = { latitude: 11.0, longitude: 76.0 };
    const p3 = { latitude: 12.0, longitude: 76.0 };

    await provider.getAlternativeRoutes(p1, destination);
    await provider.getAlternativeRoutes(p2, destination);
    // Touch p1 so p2 becomes least-recently-used
    await provider.getAlternativeRoutes(p1, destination);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(2);

    // Adding p3 should evict p2, keeping p1 cached
    await provider.getAlternativeRoutes(p3, destination);
    expect(provider.size).toBe(2);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(3);

    await provider.getAlternativeRoutes(p1, destination);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(3);

    await provider.getAlternativeRoutes(p2, destination);
    expect(inner.getAlternativeRoutes).toHaveBeenCalledTimes(4);
  });

  it('does not cache empty results or fallback responses when shouldCache rejects them', async () => {
    const emptyInner: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([]),
    };
    const emptyCache = new CachedRouteDistanceProvider(emptyInner);
    expect(await emptyCache.getAlternativeRoutes(origin, destination)).toEqual([]);
    expect(emptyCache.size).toBe(0);

    // Simulate tracked fallback inside GoogleRoutesProvider: transient 503 should not poison cache
    const fallbackRoutes = new WeakSet<RouteOption[]>();
    const baseFallback = new HaversineRouteDistanceProvider();
    const trackedFallback: IRouteDistanceProvider = {
      async getAlternativeRoutes(orig, dest) {
        const routes = await baseFallback.getAlternativeRoutes(orig, dest);
        fallbackRoutes.add(routes);
        return routes;
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          routes: [{ distanceMeters: 27400, duration: '2880s', description: 'NH 544' }],
        }),
      });

    const google = new GoogleRoutesProvider({
      apiKey: 'test-key',
      fetchFn: fetchMock as unknown as typeof fetch,
      fallback: trackedFallback,
    });
    const provider = new CachedRouteDistanceProvider(google, {
      shouldCache: (routes) => routes.length > 0 && !fallbackRoutes.has(routes),
    });

    const fallbackRes = await provider.getAlternativeRoutes(origin, destination);
    expect(fallbackRes[0].description).toBe('Estimated route');
    expect(provider.size).toBe(0);

    const recoveredRes = await provider.getAlternativeRoutes(origin, destination);
    expect(recoveredRes).toEqual([{ distanceKm: 27.4, durationMinutes: 48, description: 'NH 544' }]);
    expect(provider.size).toBe(1);

    await provider.getAlternativeRoutes(origin, destination);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('normalizes -0 coordinates in cache keys', () => {
    expect(
      buildRouteCacheKey({ latitude: -0.00001, longitude: 0 }, { latitude: 10, longitude: 76 }),
    ).toBe('0.0000,0.0000->10.0000,76.0000');
  });
});

describe('resolvePrimaryRouteMetrics', () => {
  it('selects routes[0] when multiple routes are returned and falls back to Haversine on empty or error', async () => {
    const multiProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 22.5, durationMinutes: 41, description: 'Primary' },
        { distanceKm: 26.8, durationMinutes: 45, description: 'Alt' },
      ]),
    };

    expect(await resolvePrimaryRouteMetrics(multiProvider, origin, destination)).toEqual({
      distanceKm: 22.5,
      etaMinutes: 41,
    });

    const expectedFallback = estimateTransit(origin, destination);

    const emptyProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([]),
    };
    expect(await resolvePrimaryRouteMetrics(emptyProvider, origin, destination)).toEqual(expectedFallback);

    const failingProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockRejectedValue(new Error('network error')),
    };
    expect(await resolvePrimaryRouteMetrics(failingProvider, origin, destination)).toEqual(expectedFallback);
  });
});
