import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { OnboardingTokenVerifier, onboardingTokenService } from '../services/onboarding-token.service.js';
import { DriverTokenService, driverTokenService } from '../../driver-auth/services/driver-token.service.js';

export function createOnboardingTokenMiddleware(
  verifier: OnboardingTokenVerifier = onboardingTokenService,
  accessTokenService: DriverTokenService = driverTokenService,
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedError('A driver onboarding token is required');
      const rawToken = authorization.slice('Bearer '.length);

      try {
        res.locals.driverId = await verifier.verify(rawToken);
        next();
      } catch (onboardingErr) {
        // Fallback: If onboarding token is already cleared/upgraded, accept valid driver access token
        try {
          res.locals.driverId = await accessTokenService.verifyAccessToken(rawToken);
          next();
        } catch {
          throw onboardingErr;
        }
      }
    } catch (error) {
      next(error);
    }
  };
}
