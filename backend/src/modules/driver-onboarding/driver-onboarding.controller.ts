import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.util.js';
import { IDriverOnboardingService } from './driver-onboarding.service.js';
import { completeUploadSchema, documentTypeSchema, updateLocationSchema, updateVehicleSchema, uploadUrlSchema } from './driver-onboarding.validation.js';

export class DriverOnboardingController {
  constructor(private readonly service: IDriverOnboardingService) {}

  async updateLocation(req: Request, res: Response): Promise<void> {
    await this.service.updateLocation(res.locals.driverId as string, updateLocationSchema.parse(req.body));
    sendSuccess(res, undefined, 'Location details saved');
  }

  async updateVehicle(req: Request, res: Response): Promise<void> {
    await this.service.updateVehicle(res.locals.driverId as string, updateVehicleSchema.parse(req.body));
    sendSuccess(res, undefined, 'Vehicle details saved');
  }

  async requestUploadUrl(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = uploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestUploadUrl(res.locals.driverId as string, { documentType, ...dto }), 'Upload URL created');
  }

  async completeUpload(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = completeUploadSchema.parse(req.body);
    await this.service.completeUpload(res.locals.driverId as string, { documentType, ...dto });
    sendSuccess(res, undefined, 'Document upload completed');
  }

  async getStatus(_req: Request, res: Response): Promise<void> {
    const status = await this.service.getStatus(res.locals.driverId as string);
    const rejected = status.status === 'REJECTED';
    sendSuccess(res, status, rejected ? 'Oops, some documents were rejected.' : undefined, 200, rejected ? 'REJECTED' : undefined);
  }

  async submit(_req: Request, res: Response): Promise<void> {
    await this.service.submit(res.locals.driverId as string);
    sendSuccess(res, undefined, 'Driver documents submitted for review');
  }
}
