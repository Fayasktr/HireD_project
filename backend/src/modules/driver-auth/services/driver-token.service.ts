import { createHash, randomUUID } from 'node:crypto';
import { decodeJwt, jwtVerify, SignJWT } from 'jose';
import { env } from '../../../config/env.config.js';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { DriverAuthStatus } from '../types/driver-auth.types.js';

const encoder = new TextEncoder();
const ACCESS_AUDIENCE = 'driver-api';
const REFRESH_AUDIENCE = 'driver-refresh';

function accessSecret(): Uint8Array { return encoder.encode(env.JWT_ACCESS_SECRET); }
function refreshSecret(): Uint8Array { return encoder.encode(env.JWT_REFRESH_SECRET); }

export interface IssuedDriverToken { token: string; expiresAt: Date; }

export class DriverTokenService {
  async issueAccessToken(driverId: string, status: DriverAuthStatus): Promise<string> {
    return new SignJWT({ scope: ACCESS_AUDIENCE, status })
      .setProtectedHeader({ alg: 'HS256' }).setSubject(driverId).setAudience(ACCESS_AUDIENCE)
      .setIssuedAt().setExpirationTime(env.JWT_ACCESS_EXPIRES_IN).sign(accessSecret());
  }

  async issueRefreshToken(driverId: string): Promise<IssuedDriverToken> {
    const token = await new SignJWT({ scope: REFRESH_AUDIENCE })
      .setProtectedHeader({ alg: 'HS256' }).setSubject(driverId).setAudience(REFRESH_AUDIENCE)
      .setJti(randomUUID()).setIssuedAt().setExpirationTime(env.JWT_REFRESH_EXPIRES_IN).sign(refreshSecret());
    const expiresAt = decodeJwt(token).exp;
    if (!expiresAt) throw new Error('Refresh token expiration was not set');
    return { token, expiresAt: new Date(expiresAt * 1000) };
  }

  async verifyRefreshToken(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, refreshSecret(), { audience: REFRESH_AUDIENCE });
      if (payload.scope !== REFRESH_AUDIENCE || !payload.sub) throw new UnauthorizedError('Invalid refresh token');
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
  }

  async verifyAccessToken(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, accessSecret(), { audience: ACCESS_AUDIENCE });
      if (payload.scope !== ACCESS_AUDIENCE || !payload.sub) throw new UnauthorizedError('Invalid access token');
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired access token');
    }
  }

  hashRefreshToken(token: string): string { return createHash('sha256').update(token).digest('hex'); }
}

export const driverTokenService = new DriverTokenService();
