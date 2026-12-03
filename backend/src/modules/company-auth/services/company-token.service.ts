/**
 * ==============================================================================
 * Company Token Service
 * File: company-token.service.ts
 * Manages Access Token, Setup Token, and Refresh Token issuance and verification
 * using cryptographic JOSE (JWT/JWE) and SHA-256 hashing.
 * ==============================================================================
 */

import { createHash, randomUUID } from 'node:crypto';
import { decodeJwt, jwtVerify, SignJWT } from 'jose';
import { env } from '../../../config/env.config';
import { UnauthorizedError } from '../../../shared/errors/app.error';
import { COMPANY_TOKEN_ROLES } from '../constants/company-auth.constants';
import type {
  CompanyAccessTokenPayload,
  CompanySetupTokenPayload,
  ICompanyTokenService,
  IssuedCompanyToken,
} from '../types/company-auth.types';

const encoder = new TextEncoder();
const ACCESS_AUDIENCE = 'company-api';
const SETUP_AUDIENCE = 'company-setup';
const REFRESH_AUDIENCE = 'company-refresh';

function accessSecret(): Uint8Array {
  return encoder.encode(env.JWT_ACCESS_SECRET);
}

function refreshSecret(): Uint8Array {
  return encoder.encode(env.JWT_REFRESH_SECRET);
}

export type {
  IssuedCompanyToken,
  CompanyAccessTokenPayload,
  CompanySetupTokenPayload,
};

export class CompanyTokenService implements ICompanyTokenService {
  /**
   * Issues standard company access token (15 minutes TTL)
   */
  public async issueAccessToken(companyId: string, companyName: string): Promise<string> {
    return new SignJWT({
      scope: ACCESS_AUDIENCE,
      companyName,
      role: COMPANY_TOKEN_ROLES.ADMIN,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(companyId)
      .setAudience(ACCESS_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(env.JWT_ACCESS_EXPIRES_IN)
      .sign(accessSecret());
  }

  /**
   * Issues restricted setup token for first-time password activation (15 minutes TTL)
   */
  public async issueSetupToken(companyId: string, email: string): Promise<string> {
    return new SignJWT({
      scope: SETUP_AUDIENCE,
      email,
      role: COMPANY_TOKEN_ROLES.SETUP,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(companyId)
      .setAudience(SETUP_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(accessSecret());
  }

  /**
   * Issues 7-day refresh token with unique JTI
   */
  public async issueRefreshToken(companyId: string): Promise<IssuedCompanyToken> {
    const token = await new SignJWT({ scope: REFRESH_AUDIENCE })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(companyId)
      .setAudience(REFRESH_AUDIENCE)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(env.JWT_REFRESH_EXPIRES_IN)
      .sign(refreshSecret());

    const exp = decodeJwt(token).exp;
    if (!exp) throw new Error('Refresh token expiration was not set');
    return { token, expiresAt: new Date(exp * 1000) };
  }

  /**
   * Verifies an access token and returns payload
   */
  public async verifyAccessToken(token: string): Promise<CompanyAccessTokenPayload> {
    try {
      const { payload } = await jwtVerify(token, accessSecret(), { audience: ACCESS_AUDIENCE });
      if (payload.scope !== ACCESS_AUDIENCE || !payload.sub) {
        throw new UnauthorizedError('Invalid company access token scope or subject');
      }
      return {
        companyId: payload.sub,
        companyName: (payload.companyName as string) || '',
        role: (payload.role as string) || 'COMPANY_ADMIN',
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired company access token');
    }
  }

  /**
   * Verifies a first-time password change setup token
   */
  public async verifySetupToken(token: string): Promise<CompanySetupTokenPayload> {
    try {
      const { payload } = await jwtVerify(token, accessSecret(), { audience: SETUP_AUDIENCE });
      if (payload.scope !== SETUP_AUDIENCE || !payload.sub) {
        throw new UnauthorizedError('Invalid setup token scope or subject');
      }
      return {
        companyId: payload.sub,
        email: (payload.email as string) || '',
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired setup token');
    }
  }

  /**
   * Verifies a refresh token and returns company ID
   */
  public async verifyRefreshToken(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, refreshSecret(), { audience: REFRESH_AUDIENCE });
      if (payload.scope !== REFRESH_AUDIENCE || !payload.sub) {
        throw new UnauthorizedError('Invalid company refresh token');
      }
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired company refresh token');
    }
  }

  /**
   * Hashes a raw refresh token using SHA-256 for secure database storage
   */
  public hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

export const companyTokenService = new CompanyTokenService();
