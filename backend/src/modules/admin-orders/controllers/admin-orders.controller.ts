/**
 * ==============================================================================
 * Admin Orders HTTP Controller
 * File: admin-orders.controller.ts
 *
 * Implements IAdminOrdersController for handling HTTP transport for ADM-012.
 * Adheres strictly to GEMINI.md Commandment 2 (HTTP transport only, no business logic).
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { IAdminOrdersController, IAdminOrdersService } from '../types/admin-orders.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

/**
 * Controller exposing endpoints for administrative order intake
 */
export class AdminOrdersController implements IAdminOrdersController {
  constructor(private readonly service: IAdminOrdersService) {}

  /** Handles GET /api/v1/admin/orders/analytics. */
  public async getOrderAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOrderAnalytics(req.query as any);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders
   * Creates a manual order intake and responds with 201 Created
   */
  public async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.service.createOrder(req.body);

      res.status(201).json({
        status: 'success',
        data: order,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles GET /api/v1/admin/orders/triage
   * Returns paginated triage inbox orders with 200 OK
   */
  public async getTriageOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getTriageOrders(req.query as any);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles GET /api/v1/admin/orders/:id
   * Returns full order details and candidate driver match suggestions with 200 OK
   */
  public async getOrderDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getOrderDetailsWithSuggestions(id);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/accept
   * Accepts order, locks commercial fare, generates delivery OTP, responds with 200 OK (ADM-015 / US-035)
   */
  public async acceptOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.acceptOrder(id, req.body);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/reject
   * Rejects order with mandatory reason, dispatches Brevo email, responds with 200 OK (ADM-016 / US-036)
   */
  public async rejectOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.rejectOrder(id, req.body);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles PATCH /api/v1/admin/orders/:id/fare
   * Adjusts commercial fare prior to settlement, responds with 200 OK (ADM-017 / US-039)
   */
  public async adjustFare(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.adjustFare(id, req.body);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/dispatch
   * Directly assigns driver, initializes trip, and responds with 201 Created (ADM-018 / US-041)
   */
  public async dispatchOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.dispatchOrder(id, req.body);

      res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips/:id/reassign
   * Reassigns driver for an assigned trip before departure and responds with 200 OK (ADM-019 / US-042)
   */
  public async reassignTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.reassignTrip(id, req.body);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips
   * Directly creates and dispatches a new trip to a driver (201 Created)
   */
  public async createDirectTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.createDirectTrip(req.body);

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

  /**
   * Handles GET /api/v1/admin/orders/:id/attempts
   * Retrieves full execution attempt tree and multi-attempt progression (ADM-022 / US-052)
   */
  public async getOrderAttemptTree(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getOrderAttemptTree(id);

      sendSuccess(res, result, 'Order execution attempt tree retrieved successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles GET /api/v1/admin/orders/:id/recovery-tree
   * Retrieves order recovery lifecycle audit roster and tree visualizer (ADM-030 / US-067)
   */
  public async getRecoveryTree(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getOrderRecoveryTree(id);

      sendSuccess(res, result, 'Order recovery lifecycle tree retrieved successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/otp/regenerate
   * Invalidates delivery OTP, generates fresh 4-digit code, and synchronizes with linked trip (ADM-024 / US-059)
   */
  public async regenerateOrderOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const adminId =
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub ||
        'ADMIN-SYSTEM';

      const result = await this.service.regenerateOrderOtp(id, req.body, adminId);

      sendSuccess(res, result, 'Delivery OTP regenerated and synchronized successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/otp/override-lockout
   * Overrides OTP failed entry lockout upon telephone consignee verification (ADM-025 / US-061)
   */
  public async overrideOtpLockout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const adminId =
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub ||
        'ADMIN-SYSTEM';

      const result = await this.service.overrideOtpLockout(id, req.body, adminId);

      sendSuccess(res, result, 'OTP lockout overridden successfully after consignee phone verification.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/payroll-freeze
   * Freezes commercial order amount & revenue snapshot for payroll (ADM-031 / US-068)
   */
  public async freezeOrderPayroll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const adminId =
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub ||
        'ADMIN-SYSTEM';

      const result = await this.service.freezeOrderPayroll(id, req.body, adminId);

      sendSuccess(res, result, 'Order payroll amount and revenue snapshot frozen successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/orders/:id/split-payout
   * Allocates frozen driver payout share pool across multi-driver recovery tree (ADM-032 / US-071)
   */
  public async allocateSplitPayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const adminId =
        (req as any).user?.id ||
        (req as any).user?.sub ||
        (res.locals as any)?.user?.id ||
        (res.locals as any)?.user?.sub ||
        'ADMIN-SYSTEM';

      const result = await this.service.allocateSplitPayout(id, req.body, adminId);

      sendSuccess(res, result, 'Multi-driver split payout pool allocated successfully.', 200, 'success');
    } catch (error) {
      next(error);
    }
  }
}
