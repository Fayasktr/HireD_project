import { BadRequestError, ForbiddenError } from '@/shared/errors/app.error.js';
import { Request, Response, NextFunction } from 'express';
import { hasPriceVisibility } from '@/shared/constants/staff-roles.js';
import { resolveRegionScope } from '@/shared/utils/region-scope.util.js';
import { sendSuccess } from '@/shared/utils/response.util.js';
import { IAdminOrdersController, IAdminOrdersService, OrderActorContext } from '../types/admin-orders.types.js';

export class AdminOrdersController implements IAdminOrdersController {
  constructor(private readonly service: IAdminOrdersService) {}

  private getAdminId(req: Request, res: Response): string {
    return (
      (req as any).user?.id ||
      (req as any).user?.sub ||
      (res.locals as any)?.user?.id ||
      (res.locals as any)?.user?.sub ||
      'ADMIN-SYSTEM'
    );
  }

  private getActor(req: Request, res: Response): OrderActorContext | undefined {
    const raw = (req as any).admin ?? (req as any).user ?? (res.locals as any)?.user;
    if (!raw || (!raw.role && !raw.id && !raw.sub)) return undefined;
    return {
      id: raw.id ?? raw.sub,
      role: raw.role,
      canViewPrices: raw.canViewPrices,
      ...(Array.isArray(raw.regionIds) ? { regionIds: raw.regionIds } : {}),
    };
  }

  public async getOrderAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.getActor(req, res);
      const regionIds = actor?.role === 'OPERATIONS_EXECUTIVE' ? resolveRegionScope(actor).regionIds : undefined;
      const result = await this.service.getOrderAnalytics({
        ...req.query,
        ...(regionIds && { regionIds }),
      });
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.service.createOrder(req.body, this.getActor(req, res));
      res.status(201).json({ status: 'success', data: order });
    } catch (error) {
      next(error);
    }
  }

  public async getTriageOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawQuery = (req.query ?? {}) as any;
      const actor = (req as any).admin ?? (req as any).user;
      let query = rawQuery;
      if (rawQuery.regionId || Array.isArray(actor?.regionIds) || actor?.role === 'OPERATIONS_EXECUTIVE') {
        const scope = resolveRegionScope(actor, rawQuery.regionId);
        if (scope.empty) {
          res.status(200).json({
            status: 'success',
            data: {
              items: [],
              pagination: { page: rawQuery.page ?? 1, limit: rawQuery.limit ?? 20, total: 0, totalPages: 0 },
            },
          });
          return;
        }
        if (scope.regionIds) {
          query = { ...rawQuery, regionIds: scope.regionIds };
        }
      }
      const result = await this.service.getTriageOrders(query);
      if (actor?.role === 'OPERATIONS_EXECUTIVE' && !hasPriceVisibility(actor)) {
        result.items = result.items.map((order) => ({
          ...order, amount: null, estimatedAmount: null, fareAdjustmentNote: null,
        }));
      }
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async getOrderDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.getActor(req, res);
      const result = await this.service.getOrderDetailsWithSuggestions(req.params.id, actor);
      if (actor?.role === 'OPERATIONS_EXECUTIVE' && !hasPriceVisibility(actor)) {
        result.order = {
          ...result.order, amount: null, estimatedAmount: null, cancellationFee: null, fareAdjustmentNote: null,
        };
      }
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async getOrderEstimate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const driverId = typeof req.query.driverId === 'string' ? req.query.driverId : undefined;
      const result = await this.service.getOrderEstimate(req.params.id, this.getActor(req, res), driverId);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async listCandidateDrivers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawQuery = (req.query ?? {}) as any;
      const actor = (req as any).admin ?? (req as any).user;
      let regionIds: string[] | undefined;
      if (rawQuery.regionId || Array.isArray(actor?.regionIds) || actor?.role === 'OPERATIONS_EXECUTIVE') {
        const scope = resolveRegionScope(actor, rawQuery.regionId);
        if (scope.empty) {
          res.status(200).json({ status: 'success', data: { drivers: [] } });
          return;
        }
        regionIds = scope.regionIds;
      }

      const drivers = await this.service.listCandidateDrivers({
        scheduledAt: rawQuery.scheduledAt,
        excludeTripId: rawQuery.excludeTripId,
        pickupLatitude: rawQuery.pickupLatitude,
        pickupLongitude: rawQuery.pickupLongitude,
        regionId: rawQuery.regionId,
        ...(regionIds ? { regionIds } : {}),
      });
      res.status(200).json({ status: 'success', data: { drivers } });
    } catch (error) {
      next(error);
    }
  }

  public async acceptOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.getActor(req, res);
      const result = await this.service.acceptOrder(req.params.id, req.body, actor);
      const data = actor?.role === 'OPERATIONS_EXECUTIVE' && !hasPriceVisibility(actor)
        ? { ...result, amount: null, fareAdjustmentNote: null }
        : result;
      res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  }

  public async rejectOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.rejectOrder(req.params.id, req.body);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async adjustFare(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.adjustFare(req.params.id, req.body);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async dispatchOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actorAdminId = this.getAdminId(req, res);
      const result = await this.service.dispatchOrder(
        req.params.id,
        req.body,
        actorAdminId === 'ADMIN-SYSTEM' ? undefined : actorAdminId,
        this.getActor(req, res),
      );
      res.status(201).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async reassignTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actorAdminId = this.getAdminId(req, res);
      const result = await this.service.reassignTrip(
        req.params.id,
        req.body,
        actorAdminId === 'ADMIN-SYSTEM' ? undefined : actorAdminId,
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  public async createDirectTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const creatorAdminId =
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub;
      const result = await this.service.createDirectTrip({
        ...req.body,
        creatorAdminId,
      });

      res.status(201).json({
        status: 'success',
        data: {
          trip: result,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  public async approveBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const approverStaffId =
        (req as any).admin?.id ||
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub;
      const result = await this.service.approveBackdatedTrip(id, approverStaffId);

      res.status(200).json({
        status: 'success',
        message: 'Offline trip verified and approved successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  public async rejectBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reviewerStaffId =
        (req as any).admin?.id ||
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub;
      const result = await this.service.rejectBackdatedTrip(req.params.id, reviewerStaffId, req.body.reason);
      sendSuccess(res, result, 'Offline trip rejected successfully', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async editPreStartTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const editorAdminId =
        (req as any).admin?.id || this.getAdminId(req, res);
      const rawActor = (req as any).admin ?? (req as any).user ?? (res.locals as any)?.user;
      const result = Array.isArray(rawActor?.regionIds)
        ? await this.service.editPreStartTrip(req.params.id, req.body, editorAdminId, {
            id: rawActor.id ?? rawActor.sub,
            role: rawActor.role,
            canViewPrices: rawActor.canViewPrices,
            regionIds: rawActor.regionIds,
          })
        : await this.service.editPreStartTrip(req.params.id, req.body, editorAdminId);
      sendSuccess(
        res,
        result,
        'Trip updated successfully before start',
        200,
        'success',
      );
    } catch (error) {
      next(error);
    }
  }

  public async editTripAmount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const editorAdminId =
        (req as any).admin?.id || this.getAdminId(req, res);
      const rawActor = (req as any).admin ?? (req as any).user ?? (res.locals as any)?.user;
      const actor = Array.isArray(rawActor?.regionIds)
        ? {
            id: rawActor.id ?? rawActor.sub,
            role: rawActor.role,
            canViewPrices: rawActor.canViewPrices,
            regionIds: rawActor.regionIds,
          }
        : this.getActor(req, res);
      const result = await this.service.editTripAmount(req.params.id, req.body, editorAdminId, actor);
      sendSuccess(res, result, 'Trip amount updated successfully', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async createBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const creatorAdminId =
        (req as any).admin?.id || this.getAdminId(req, res);
      const actor = this.getActor(req, res);
      if (actor?.role === 'OPERATIONS_EXECUTIVE') {
        if (!req.body.pickupRegionId) throw new BadRequestError('Select a pickup region for this trip.');
        if (req.body.tripAmount > 0) throw new ForbiddenError('Operations cannot set the trip amount.');
        resolveRegionScope(actor, req.body.pickupRegionId);
      }
      const result = await this.service.createBackdatedTrip(req.body, creatorAdminId);
      sendSuccess(res, result, 'Offline trip created and queued for second-admin review', 201, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async listPendingBackdatedReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);
      const result = await this.service.listPendingBackdatedReviews(page, limit, res.locals.user?.role === 'LEAD_HEAD' ? resolveRegionScope(res.locals.user).regionIds : undefined);
      sendSuccess(res, result, 'Pending offline trip reviews retrieved successfully', 200, 'success');
    } catch (error) {
      next(error);
    }
  }
  public async getOrderAttemptTree(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOrderAttemptTree(req.params.id);
      sendSuccess(res, result, 'Order execution attempt tree retrieved successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async getRecoveryTree(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.getActor(req, res);
      const scoped = actor?.role === 'OPERATIONS_EXECUTIVE' || actor?.role === 'LEAD_HEAD';
      const result = scoped
        ? await this.service.getOrderRecoveryTree(req.params.id, resolveRegionScope(actor).regionIds)
        : await this.service.getOrderRecoveryTree(req.params.id);
      sendSuccess(res, result, 'Order recovery lifecycle tree retrieved successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async regenerateOrderOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.regenerateOrderOtp(req.params.id, req.body, this.getAdminId(req, res));
      sendSuccess(res, result, 'Delivery OTP regenerated and synchronized successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async overrideOtpLockout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.overrideOtpLockout(req.params.id, req.body, this.getAdminId(req, res));
      sendSuccess(res, result, 'OTP lockout overridden successfully after consignee phone verification.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async freezeOrderPayroll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.freezeOrderPayroll(req.params.id, req.body, this.getAdminId(req, res));
      sendSuccess(res, result, 'Order payroll amount and revenue snapshot frozen successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async allocateSplitPayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.allocateSplitPayout(req.params.id, req.body, this.getAdminId(req, res));
      sendSuccess(res, result, 'Multi-driver split payout pool allocated successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  public async decideCreditHold(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.decideCreditHold(req.params.id, req.body, this.getAdminId(req, res));
      sendSuccess(res, result, 'Order credit hold decision recorded successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }
}
