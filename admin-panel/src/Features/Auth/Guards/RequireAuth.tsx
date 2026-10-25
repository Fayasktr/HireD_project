import { PrivateRoute, type PrivateRouteProps } from './PrivateRoute'

export function RequireAuth(props: PrivateRouteProps) {
  return <PrivateRoute {...props} />
}
