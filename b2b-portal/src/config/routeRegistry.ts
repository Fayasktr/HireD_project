/**
 * Declarative Route Metadata Registry conforming to Open/Closed Principle (OCP).
 * New pages and routes can be registered here without modifying navigation or topbar components.
 */

export interface RouteMetadata {
  pathPattern: RegExp | string;
  title: string;
  subtitle?: string;
  layout?: 'dashboard' | 'auth';
}

export const ROUTE_REGISTRY: RouteMetadata[] = [
  {
    pathPattern: /^\/book(-driver)?(\/.*)?$/i,
    title: 'Request a Driver',
  },
  {
    pathPattern: /^\/(vehicles?|fleet|dashboard\/fleet)(\/.*)?$/i,
    title: 'Fleet & Vehicles',
  },
  {
    pathPattern: /^\/(requests?|my-requests?)(\/.*)?$/i,
    title: 'My Requests',
  },
  {
    pathPattern: /^\/(active-trips?)(\/.*)?$/i,
    title: 'Active Trips',
  },
  {
    pathPattern: /^\/(trip-history|history)(\/.*)?$/i,
    title: 'Trip History',
  },
  {
    pathPattern: /^\/(invoices?)(\/.*)?$/i,
    title: 'Invoices',
  },
  {
    pathPattern: /^\/rate-card(\/.*)?$/i,
    title: 'Rate Card',
  },
  {
    pathPattern: /^\/(team|team-access)(\/.*)?$/i,
    title: 'Team & Access',
  },
  {
    pathPattern: /^\/(profile|company-profile)(\/.*)?$/i,
    title: 'Company Profile',
  },
  {
    pathPattern: /^\/(dashboard)?$/i,
    title: 'Dashboard',
  },
];

/**
 * Resolves page title declaratively from current pathname and registry.
 */
export function resolveRouteTitle(pathname: string, explicitTitle?: string): string {
  if (explicitTitle && explicitTitle.trim()) {
    return explicitTitle.trim();
  }

  const normalized = pathname.toLowerCase();
  for (const route of ROUTE_REGISTRY) {
    if (typeof route.pathPattern === 'string') {
      if (normalized === route.pathPattern || normalized.startsWith(route.pathPattern)) {
        return route.title;
      }
    } else if (route.pathPattern.test(normalized)) {
      return route.title;
    }
  }

  return 'Dashboard';
}
