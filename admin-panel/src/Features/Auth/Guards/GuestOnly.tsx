import { PublicRoute, type PublicRouteProps } from './PublicRoute'

export function GuestOnly(props: PublicRouteProps) {
  return <PublicRoute {...props} />
}
