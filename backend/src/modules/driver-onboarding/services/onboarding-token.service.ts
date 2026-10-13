import { jwtVerify, SignJWT } from 'jose';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { env } from '../../../config/env.config.js';

const encoder = new TextEncoder();
const AUDIENCE = 'driver-onboarding';

function secret(): Uint8Array {
  if (!env.ONBOARDING_JWT_SECRET) throw new Error('ONBOARDING_JWT_SECRET is required to use driver onboarding');
  return encoder.encode(env.ONBOARDING_JWT_SECRET);
}

export interface OnboardingTokenIssuer {
  issue(driverId: string): Promise<string>;
}

export interface OnboardingTokenVerifier {
  verify(token: string): Promise<string>;
}

class OnboardingTokenService implements OnboardingTokenIssuer, OnboardingTokenVerifier {
  async issue(driverId: string): Promise<string> {
    return new SignJWT({ scope: AUDIENCE })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(driverId)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(env.ONBOARDING_JWT_EXPIRES_IN)
      .sign(secret());
  }

  async verify(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
      if (payload.scope !== AUDIENCE || !payload.sub) throw new UnauthorizedError('Invalid onboarding token');
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired onboarding token');
    }
  }
}

export const onboardingTokenService = new OnboardingTokenService();
