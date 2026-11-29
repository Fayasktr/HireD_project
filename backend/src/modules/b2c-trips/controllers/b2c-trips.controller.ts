import { Request, Response } from 'express';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { IB2CTripsService } from '../services/b2c-trips.service.js';
import {
  createB2CPackageSchema,
  createB2CTripSchema,
  submitCustomerFeedbackSchema,
  updateB2CPackageSchema,
} from '../validations/b2c-trips.validation.js';

export class B2CTripsController {
  constructor(private readonly service: IB2CTripsService) {}

  async createPackage(req: Request, res: Response): Promise<Response> {
    const dto = createB2CPackageSchema.parse(req.body);
    const user = (req as any).user as { sub?: string; role?: string } | undefined;
    const actor = user?.sub && user?.role ? { sub: user.sub, role: user.role } : undefined;
    const result = await this.service.createPackage(dto, actor);
    if ('pendingApproval' in result && result.pendingApproval) {
      return res.status(202).json({
        success: true,
        message: result.message,
        data: result,
      });
    }
    return res.status(201).json({
      success: true,
      message: 'B2C package created successfully',
      data: result,
    });
  }

  async updatePackage(req: Request, res: Response): Promise<Response> {
    const { id } = req.params;
    const dto = updateB2CPackageSchema.parse(req.body);
    const user = (req as any).user as { sub?: string; role?: string } | undefined;
    const actor = user?.sub && user?.role ? { sub: user.sub, role: user.role } : undefined;
    const result = await this.service.updatePackage(id, dto, actor);
    if ('pendingApproval' in result && result.pendingApproval) {
      return res.status(202).json({
        success: true,
        message: result.message,
        data: result,
      });
    }
    return res.status(200).json({
      success: true,
      message: 'B2C package updated successfully',
      data: result,
    });
  }

  async listPackages(req: Request, res: Response): Promise<Response> {
    const includeInactive = req.query.includeInactive === 'true';
    const result = await this.service.listPackages(includeInactive);
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async createB2CTrip(req: Request, res: Response): Promise<Response> {
    const dto = createB2CTripSchema.parse(req.body);
    const result = await this.service.createB2CTrip(dto);
    return res.status(201).json({
      success: true,
      message: 'B2C trip booked successfully. Tracking token and SMS OTP dispatched.',
      data: result,
    });
  }

  async listB2CTrips(req: Request, res: Response): Promise<Response> {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const user = (req as any).user as { role?: string; regionIds?: string[] } | undefined;
    let regionIds: string[] | undefined;
    if (user && Array.isArray(user.regionIds)) {
      const scope = resolveRegionScope({ role: user.role, regionIds: user.regionIds });
      if (scope.empty) {
        return res.status(200).json({
          success: true,
          data: { items: [], total: 0, page, limit },
        });
      }
      regionIds = scope.regionIds;
    }
    const result = await this.service.listB2CTrips(page, limit, regionIds);
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async getOtpLink(req: Request, res: Response): Promise<Response> {
    const { tripId } = req.params;
    const result = await this.service.getOtpLink(tripId);
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async generateInvoice(req: Request, res: Response): Promise<Response> {
    const { tripId } = req.params;
    const result = await this.service.generateB2CInvoice(tripId);
    return res.status(200).json({
      success: true,
      message: 'B2C invoice generated successfully',
      data: result,
    });
  }

  async getPublicTracking(req: Request, res: Response): Promise<Response> {
    const { token } = req.params;
    const result = await this.service.getPublicTracking(token);
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async submitCustomerFeedback(req: Request, res: Response): Promise<Response> {
    const { token } = req.params;
    const dto = submitCustomerFeedbackSchema.parse(req.body);
    const result = await this.service.submitCustomerFeedback(token, dto);
    return res.status(200).json({
      success: true,
      message: result.message,
    });
  }
}
