import type { ReactNode } from 'react';

export interface RouteGuardProps {
  children?: ReactNode;
  redirectTo?: string;
}

export interface PrivateRouteProps extends RouteGuardProps {
  /**
   * Optional array of roles permitted to access this route.
   * If provided and user's role is not included, redirect will occur.
   */
  allowedRoles?: string[];
}

export interface PublicRouteProps extends RouteGuardProps {
  /**
   * If true (default), authenticated users are redirected away from this route to the dashboard.
   * If false, the route is open to both authenticated and guest users.
   */
  restricted?: boolean;
}
