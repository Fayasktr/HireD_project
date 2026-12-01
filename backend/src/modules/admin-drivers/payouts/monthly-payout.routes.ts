import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { Router, RequestHandler } from 'express';
import { MonthlyPayoutService } from './monthly-payout.service.js';
import { monthlyPayoutQuery, monthlyPayoutParams, monthlyPayoutDetailQuery, monthlyPayoutAction } from './monthly-payout.validation.js';
import { validateBody, validateParams, validateQuery, honeypotTrap } from '../middlewares/admin-drivers.middleware.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { ForbiddenError, UnauthorizedError } from '../../../shared/errors/app.error.js';
export function monthlyPayoutRouter(service: MonthlyPayoutService, auth: RequestHandler) {
    const router = Router();
    router.use(auth);
    const regionalScope = (actor: { role?: string; regionIds?: string[] } | undefined) =>
        actor?.role === 'LEAD_HEAD' ? resolveRegionScope(actor).regionIds : undefined;
    router.get('/', validateQuery(monthlyPayoutQuery), async (req, res, next) => { try {
        const regionIds = regionalScope(res.locals.user);
        const query = monthlyPayoutQuery.parse(req.query);
        sendSuccess(res, await service.list({ ...query, ...(regionIds ? { regionIds } : {}) }), 'Monthly payouts fetched');
    }
    catch (e) {
        next(e);
    } });
    router.get('/:driverId', validateParams(monthlyPayoutParams), validateQuery(monthlyPayoutDetailQuery), async (req, res, next) => { try {
        sendSuccess(res, await service.detail(req.params.driverId!, String(req.query.month), regionalScope(res.locals.user)), 'Monthly payout fetched');
    }
    catch (e) {
        next(e);
    } });
    for (const action of ['settle', 'hold'] as const)
        router.post(`/:driverId/${action}`, honeypotTrap, validateParams(monthlyPayoutParams), validateBody(monthlyPayoutAction), async (req, res, next) => {
            try {
                const user = ((req as typeof req & {
                    user?: {
                        sub?: string;
                        id?: string;
                        role?: string;
                    };
                }).user ?? res.locals.user) as {
                    sub?: string;
                    id?: string;
                    role?: string;
                } | undefined;
                if (user?.role === 'LEAD_HEAD') throw new ForbiddenError('Lead/Head accounts can view payroll.');
                const adminId = user?.sub || user?.id;
                if (!adminId)
                    throw new UnauthorizedError('Admin authentication required');
                sendSuccess(res, await service.action(req.params.driverId!, req.body.month, adminId, action === 'hold', req.body.reason), 'Monthly payout updated');
            }
            catch (e) {
                next(e);
            }
        });
    return router;
}
