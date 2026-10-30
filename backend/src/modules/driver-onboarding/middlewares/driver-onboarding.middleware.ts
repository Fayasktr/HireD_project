import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { OnboardingTokenVerifier, onboardingTokenService } from '../services/onboarding-token.service.js';

export function createOnboardingTokenMiddleware(verifier: OnboardingTokenVerifier = onboardingTokenService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedError('A driver onboarding token is required');
      res.locals.driverId = await verifier.verify(authorization.slice('Bearer '.length));
      next();
    } catch (error) {
      next(error);
    }
  };
}
