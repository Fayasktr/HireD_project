import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { IDriverOnboardingService } from '../services/driver-onboarding.service.js';
import {
  completePassbookUploadSchema,
  completeUploadSchema,
  documentTypeSchema,
  passbookUploadUrlSchema,
  patchOperationalDetailsSchema,
  updateBankAccountSchema,
  updateLocationSchema,
  updateOperationalDetailsSchema,
  updateVehicleSchema,
  uploadUrlSchema,
  upsertDriverAddressSchema,
} from '../validations/driver-onboarding.validation.js';

export class DriverOnboardingController {
  constructor(private readonly service: IDriverOnboardingService) {}

  async getAddress(_req: Request, res: Response): Promise<void> {
    const address = await this.service.getAddress(res.locals.driverId as string);
    sendSuccess(res, address, 'Residential address retrieved');
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    const dto = upsertDriverAddressSchema.parse(req.body);
    const saved = await this.service.updateAddress(res.locals.driverId as string, dto);
    sendSuccess(res, saved, 'Residential address saved');
  }

  async getOperationalDetails(_req: Request, res: Response): Promise<void> {
    const details = await this.service.getOperationalDetails(res.locals.driverId as string);
    sendSuccess(res, details, 'Operational details retrieved');
  }

  async updateOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = updateOperationalDetailsSchema.parse(req.body);
    await this.service.updateOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Operational details saved');
  }

  async patchOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = patchOperationalDetailsSchema.parse(req.body);
    await this.service.patchOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Operational details updated');
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    await this.service.updateLocation(res.locals.driverId as string, updateLocationSchema.parse(req.body));
    sendSuccess(res, undefined, 'Location details saved');
  }

  async updateVehicle(req: Request, res: Response): Promise<void> {
    await this.service.updateVehicle(res.locals.driverId as string, updateVehicleSchema.parse(req.body));
    sendSuccess(res, undefined, 'Vehicle details saved');
  }

  async updateBankAccount(req: Request, res: Response): Promise<void> {
    await this.service.updateBankAccount(res.locals.driverId as string, updateBankAccountSchema.parse(req.body));
    sendSuccess(res, undefined, 'Bank details saved');
  }

  async requestPassbookUploadUrl(req: Request, res: Response): Promise<void> {
    const { contentType } = passbookUploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestPassbookUploadUrl(res.locals.driverId as string, contentType), 'Upload URL created');
  }

  async completePassbookUpload(req: Request, res: Response): Promise<void> {
    await this.service.completePassbookUpload(res.locals.driverId as string, completePassbookUploadSchema.parse(req.body));
    sendSuccess(res, undefined, 'Passbook upload completed');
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
    const response = this.getStatusResponse(status.status);
    sendSuccess(res, status, response.message, 200, response.status, true);
  }

  private getStatusResponse(status: Awaited<ReturnType<IDriverOnboardingService['getStatus']>>['status']): { status: string; message: string } {
    switch (status) {
      case 'REJECTED': return { status: 'REJECTED', message: 'Oops, some documents were rejected.' };
      case 'ACTIVE': return { status: 'APPROVED', message: 'Your onboarding has been approved.' };
      case 'SUSPENDED': return { status: 'SUSPENDED', message: 'Your driver account is suspended.' };
      case 'PENDING_REVIEW': return { status: 'PENDING', message: 'Your documents are pending review.' };
      default: return { status: 'PENDING', message: 'Complete your onboarding details and upload all required documents.' };
    }
  }

  async submit(_req: Request, res: Response): Promise<void> {
    await this.service.submit(res.locals.driverId as string);
    sendSuccess(res, undefined, 'Driver documents submitted for review');
  }
}
