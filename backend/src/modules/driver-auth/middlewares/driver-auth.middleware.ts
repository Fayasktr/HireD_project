import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { DriverTokenService, driverTokenService } from '../services/driver-token.service.js';
import { OnboardingTokenVerifier, onboardingTokenService } from '../../driver-onboarding/services/onboarding-token.service.js';

export function createDriverAccessTokenMiddleware(tokenService: DriverTokenService = driverTokenService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedError('A driver access token is required');
      res.locals.driverId = await tokenService.verifyAccessToken(authorization.slice('Bearer '.length));
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function createDriverSessionMiddleware(
  tokenService: DriverTokenService = driverTokenService,
  onboardingVerifier: OnboardingTokenVerifier = onboardingTokenService,
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) {
        throw new UnauthorizedError('A driver authentication token is required');
      }
      const rawToken = authorization.slice('Bearer '.length);

      try {
        res.locals.driverId = await tokenService.verifyAccessToken(rawToken);
        next();
      } catch (accessErr) {
        try {
          res.locals.driverId = await onboardingVerifier.verify(rawToken);
          next();
        } catch {
          throw accessErr;
        }
      }
    } catch (error) {
      next(error);
    }
  };
}
