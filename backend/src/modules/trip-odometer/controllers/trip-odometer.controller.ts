import { resolveRegionScope } from '@/shared/utils/region-scope.util.js';
import { Request, Response } from 'express';
import { ITripOdometerService } from '../services/trip-odometer.service.js';
import {
  discrepancyQuerySchema,
  endOdometerSchema,
  odometerExplanationSchema,
  resolveOdometerDiscrepancySchema,
  startOdometerSchema,
} from '../validations/trip-odometer.validation.js';

export class TripOdometerController {
  constructor(private readonly service: ITripOdometerService) {}

  async startOdometer(req: Request, res: Response): Promise<Response> {
    const driverId = res.locals.driverId ?? (req as any).driverId ?? (req as any).user?.driverId;
    const { tripId } = req.params;
    const dto = startOdometerSchema.parse(req.body);

    const result = await this.service.recordStartOdometer(driverId, tripId, dto);
    return res.status(200).json({
      success: true,
      message: 'Start odometer reading recorded successfully',
      data: result,
    });
  }

  async endOdometer(req: Request, res: Response): Promise<Response> {
    const driverId = res.locals.driverId ?? (req as any).driverId ?? (req as any).user?.driverId;
    const { tripId } = req.params;
    const dto = endOdometerSchema.parse(req.body);

    const result = await this.service.recordEndOdometer(driverId, tripId, dto);
    return res.status(200).json({
      success: true,
      message: result.isDiscrepancyHeld
        ? 'End odometer recorded. Discrepancy threshold exceeded (>10%). Payout held pending explanation.'
        : 'End odometer reading recorded successfully',
      data: result,
    });
  }

  async submitExplanation(req: Request, res: Response): Promise<Response> {
    const driverId = res.locals.driverId ?? (req as any).driverId ?? (req as any).user?.driverId;
    const { tripId } = req.params;
    const dto = odometerExplanationSchema.parse(req.body);

    const result = await this.service.submitExplanation(driverId, tripId, dto);
    return res.status(200).json({
      success: true,
      message: 'Explanation submitted for review',
      data: result,
    });
  }

  async getVerification(req: Request, res: Response): Promise<Response> {
    const { tripId } = req.params;
    const result = await this.service.getVerification(tripId);
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async listDiscrepancies(req: Request, res: Response): Promise<Response> {
    const query = discrepancyQuerySchema.parse(req.query);
    const actor = res.locals.user;
    const regionIds = actor?.role === 'LEAD_HEAD' ? resolveRegionScope(actor).regionIds : undefined;
    const result = await this.service.listDiscrepancies({ ...query, regionIds });
    return res.status(200).json({
      success: true,
      data: result,
    });
  }

  async resolveDiscrepancy(req: Request, res: Response): Promise<Response> {
    const staffAdminId = (req as any).user?.sub ?? (req as any).user?.id ?? (req as any).user?.userId;
    const { tripId } = req.params;
    const dto = resolveOdometerDiscrepancySchema.parse(req.body);

    const result = await this.service.resolveDiscrepancy(staffAdminId, tripId, dto);
    return res.status(200).json({
      success: true,
      message: 'Odometer discrepancy resolved',
      data: result,
    });
  }
}
