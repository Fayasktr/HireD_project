import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { IDriverDetailsService } from '../services/driver-details.service.js';
import { documentTypeSchema } from '../../driver-onboarding/validations/driver-onboarding.validation.js';

export class DriverDetailsController {
  constructor(private readonly service: IDriverDetailsService) {}

  async getPersonalInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getPersonalInfo(res.locals.driverId as string), 'Driver personal information retrieved');
  }

  async getVehicleInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getVehicleInfo(res.locals.driverId as string), 'Driver vehicle information retrieved');
  }

  async getBankDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getBankDetails(res.locals.driverId as string), 'OK');
  }

  async getDocuments(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string), 'Driver documents retrieved');
  }

  async getDocument(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string, documentType), 'Driver document retrieved');
  }
}
