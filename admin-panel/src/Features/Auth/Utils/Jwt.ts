import { STAFF_ROLES } from '@/Lib/Constants'
import type { AuthAdmin } from '../Types'

export function decodeJwtAdmin(token: string): AuthAdmin | undefined {
  if (!token || typeof token !== 'string') return undefined
  try {
    const parts = token.split('.')
    if (parts.length < 2) return undefined
    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    let jsonStr = ''
    if (typeof atob === 'function') {
      try {
        jsonStr = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        )
      } catch {
        jsonStr = atob(base64)
      }
    } else if (typeof globalThis !== 'undefined' && 'Buffer' in globalThis) {
      const bufferObj = (globalThis as unknown as { Buffer: { from: (b: string, enc: string) => { toString: (e: string) => string } } }).Buffer
      jsonStr = bufferObj.from(base64, 'base64').toString('utf-8')
    }
    if (!jsonStr) return undefined
    const parsed = JSON.parse(jsonStr)
    if (!parsed || typeof parsed !== 'object') return undefined
    const email = typeof parsed.email === 'string' ? parsed.email : ''
    const role = typeof parsed.role === 'string' ? parsed.role : undefined
    const id = String(parsed.sub || parsed.id || '')
    if (!id && !email) return undefined

    const regionIds = Array.isArray(parsed.regionIds) ? parsed.regionIds : undefined
    const regions = Array.isArray(parsed.regions) ? parsed.regions : undefined
    const canViewPrices = typeof parsed.canViewPrices === 'boolean' ? parsed.canViewPrices : undefined

    return {
      id,
      email,
      name: String(parsed.name || (email ? email.split('@')[0] : 'Admin')),
      isSuperAdmin: Boolean(
        parsed.isSuperAdmin ||
          role === STAFF_ROLES.SUPER_ADMIN ||
          role === 'super_admin' ||
          role === 'superadmin'
      ),
      role,
      regionIds,
      regions,
      canViewPrices,
    }
  } catch {
    return undefined
  }
}

export function getJwtExpiry(token: string): number | null {
  if (!token || typeof token !== 'string') return null
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    let jsonStr = ''
    if (typeof atob === 'function') {
      try {
        jsonStr = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        )
      } catch {
        jsonStr = atob(base64)
      }
    } else if (typeof globalThis !== 'undefined' && 'Buffer' in globalThis) {
      const bufferObj = (globalThis as unknown as { Buffer: { from: (b: string, enc: string) => { toString: (e: string) => string } } }).Buffer
      jsonStr = bufferObj.from(base64, 'base64').toString('utf-8')
    }
    if (!jsonStr) return null
    const parsed = JSON.parse(jsonStr)
    return typeof parsed?.exp === 'number' ? parsed.exp : null
  } catch {
    return null
  }
}

