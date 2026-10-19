import { createHash, randomUUID } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '../../../config/env.config.js';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';

const encoder = new TextEncoder();
const AUDIENCE = 'driver-password-reset';

function secret(): Uint8Array { return encoder.encode(env.JWT_PASSWORD_RESET_SECRET); }
function hashPassword(passwordHash: string): string {
  return createHash('sha256').update(passwordHash).digest('hex');
}

export class DriverPasswordResetTokenService {
  async issue(driverId: string, passwordHash: string): Promise<string> {
    return new SignJWT({ scope: AUDIENCE, passwordHash: hashPassword(passwordHash) })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(driverId)
      .setAudience(AUDIENCE)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(env.JWT_PASSWORD_RESET_EXPIRES_IN)
      .sign(secret());
  }

  async verify(token: string): Promise<{ driverId: string; passwordHash: string }> {
    try {
      const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
      if (payload.scope !== AUDIENCE || !payload.sub || typeof payload.passwordHash !== 'string') {
        throw new UnauthorizedError('Invalid or expired password reset token');
      }
      return { driverId: payload.sub, passwordHash: payload.passwordHash };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired password reset token');
    }
  }

  matchesPasswordHash(tokenHash: string, passwordHash: string): boolean {
    return tokenHash === hashPassword(passwordHash);
  }
}

export const driverPasswordResetTokenService = new DriverPasswordResetTokenService();
