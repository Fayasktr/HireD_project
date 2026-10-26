import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { completePassbookUploadSchema, documentTypeSchema, passbookUploadUrlSchema } from '../../../shared/driver-documents/index.js';
import { patchVehicleSchema } from '../../driver-onboarding/validations/driver-onboarding.validation.js';
import { IDriverDetailsService } from '../services/driver-details.service.js';
import { IDriverVehicleCapabilitiesService } from '../services/driver-vehicle-capabilities.service.js';
import { completeProfilePictureUploadSchema, requestProfilePictureUploadSchema, updateBankDetailsSchema } from '../validations/driver-details.validation.js';

export class DriverDetailsController {
  constructor(
    private readonly service: IDriverDetailsService,
    private readonly vehicleCapabilities: IDriverVehicleCapabilitiesService,
  ) {}

  async getPersonalInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getPersonalInfo(res.locals.driverId as string), 'Driver personal information retrieved');
  }

  async getVehicleInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getVehicleInfo(res.locals.driverId as string), 'Driver vehicle information retrieved');
  }

  async getVehicleCapabilities(_req: Request, res: Response): Promise<void> {
    const capabilities = await this.vehicleCapabilities.get(res.locals.driverId as string);
    sendSuccess(res, capabilities, 'Vehicle capabilities retrieved');
  }

  async patchVehicleCapabilities(req: Request, res: Response): Promise<void> {
    await this.vehicleCapabilities.patch(
      res.locals.driverId as string,
      patchVehicleSchema.parse(req.body),
    );
    sendSuccess(res, null, 'Vehicle capabilities updated');
  }

  async getBankDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getBankDetails(res.locals.driverId as string), 'OK');
  }

  async updateBankDetails(req: Request, res: Response): Promise<void> {
    await this.service.updateBankDetails(res.locals.driverId as string, updateBankDetailsSchema.parse(req.body));
    sendSuccess(res, undefined, 'Bank details updated');
  }

  async requestProfilePictureUpload(req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.requestProfilePictureUpload(res.locals.driverId as string, requestProfilePictureUploadSchema.parse(req.body)), 'Profile picture upload URL created');
  }

  async completeProfilePictureUpload(req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.completeProfilePictureUpload(res.locals.driverId as string, completeProfilePictureUploadSchema.parse(req.body)), 'Profile picture updated');
  }

  async requestPassbookUploadUrl(req: Request, res: Response): Promise<void> {
    const { contentType } = passbookUploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestPassbookUploadUrl(res.locals.driverId as string, contentType), 'Passbook upload URL created');
  }

  async completePassbookUpload(req: Request, res: Response): Promise<void> {
    await this.service.completePassbookUpload(res.locals.driverId as string, completePassbookUploadSchema.parse(req.body));
    sendSuccess(res, undefined, 'Passbook updated');
  }

  async getDocuments(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string), 'Driver documents retrieved');
  }

  async getDocument(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string, documentType), 'Driver document retrieved');
  }
}
