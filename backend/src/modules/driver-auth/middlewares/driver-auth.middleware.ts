import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { DriverTokenService, driverTokenService } from '../services/driver-token.service.js';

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
