import { NextFunction, Request, Response, Router } from 'express';
import { env } from '../../../config/env.config.js';
import { sendError } from '../../../shared/utils/response.util.js';
import { validateBody } from '../../company-auth/middlewares/company-auth.middleware.js';
import { DriverNotificationController } from '../controllers/driver-notification.controller.js';
import { sendDriverNotificationSchema } from '../validations/driver-notification.validation.js';

function requireDevelopmentEnvironment(_req: Request, res: Response, next: NextFunction): void {
  if (env.NODE_ENV !== 'development') {
    sendError(res, 'NOT_FOUND', 'Not found', 404);
    return;
  }
  next();
}

export function createDriverNotificationRouter(controller: DriverNotificationController): Router {
  const router = Router();
  router.use(requireDevelopmentEnvironment);
  router.get('/drivers', controller.listRecipients);
  router.post('/send', validateBody(sendDriverNotificationSchema), controller.send);
  return router;
}
