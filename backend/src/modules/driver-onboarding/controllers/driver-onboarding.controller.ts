import { DriverStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util';
import { IDriverOnboardingService } from '../services/driver-onboarding.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { DRIVER_ONBOARDING_MESSAGES } from '../constants/driver-onboarding.constants';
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
} from '../validations/driver-onboarding.validation';

export class DriverOnboardingController {
  constructor(private readonly service: IDriverOnboardingService) {}

  async getAddress(_req: Request, res: Response): Promise<void> {
    const address = await this.service.getAddress(res.locals.driverId as string);
    sendSuccess(res, address, DRIVER_ONBOARDING_MESSAGES.ADDRESS_RETRIEVED);
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    const dto = upsertDriverAddressSchema.parse(req.body);
    const saved = await this.service.updateAddress(res.locals.driverId as string, dto);
    sendSuccess(res, saved, DRIVER_ONBOARDING_MESSAGES.ADDRESS_SAVED);
  }

  async getOperationalDetails(_req: Request, res: Response): Promise<void> {
    const details = await this.service.getOperationalDetails(res.locals.driverId as string);
    sendSuccess(res, details, DRIVER_ONBOARDING_MESSAGES.OPERATIONAL_DETAILS_RETRIEVED);
  }

  async updateOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = updateOperationalDetailsSchema.parse(req.body);
    await this.service.updateOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.OPERATIONAL_DETAILS_SAVED);
  }

  async patchOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = patchOperationalDetailsSchema.parse(req.body);
    await this.service.patchOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.OPERATIONAL_DETAILS_UPDATED);
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    await this.service.updateLocation(res.locals.driverId as string, updateLocationSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.LOCATION_SAVED);
  }

  async updateVehicle(req: Request, res: Response): Promise<void> {
    await this.service.updateVehicle(res.locals.driverId as string, updateVehicleSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.VEHICLE_SAVED);
  }

  async updateBankAccount(req: Request, res: Response): Promise<void> {
    await this.service.updateBankAccount(res.locals.driverId as string, updateBankAccountSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.BANK_SAVED);
  }

  async requestPassbookUploadUrl(req: Request, res: Response): Promise<void> {
    const { contentType } = passbookUploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestPassbookUploadUrl(res.locals.driverId as string, contentType), DRIVER_ONBOARDING_MESSAGES.UPLOAD_URL_CREATED);
  }

  async completePassbookUpload(req: Request, res: Response): Promise<void> {
    await this.service.completePassbookUpload(res.locals.driverId as string, completePassbookUploadSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.PASSBOOK_UPLOAD_COMPLETED);
  }

  async requestUploadUrl(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = uploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestUploadUrl(res.locals.driverId as string, { documentType, ...dto }), DRIVER_ONBOARDING_MESSAGES.UPLOAD_URL_CREATED);
  }

  async completeUpload(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = completeUploadSchema.parse(req.body);
    await this.service.completeUpload(res.locals.driverId as string, { documentType, ...dto });
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.DOCUMENT_UPLOAD_COMPLETED);
  }

  async getStatus(_req: Request, res: Response): Promise<void> {
    const status = await this.service.getStatus(res.locals.driverId as string);
    const response = this.getStatusResponse(status.status);
    sendSuccess(res, status, response.message, HTTP_STATUS.OK, response.status, true);
  }

  private getStatusResponse(status: Awaited<ReturnType<IDriverOnboardingService['getStatus']>>['status']): { status: string; message: string } {
    switch (status) {
      case 'REJECTED': return { status: 'REJECTED', message: 'Oops, some documents were rejected.' };
      case DriverStatus.ACTIVE: return { status: 'APPROVED', message: 'Your onboarding has been approved.' };
      case DriverStatus.SUSPENDED: return { status: DriverStatus.SUSPENDED, message: 'Your driver account is suspended.' };
      case DriverStatus.PENDING_REVIEW: return { status: 'PENDING', message: 'Your documents are pending review.' };
      default: return { status: 'PENDING', message: 'Complete your onboarding details and upload all required documents.' };
    }
  }

  async submit(_req: Request, res: Response): Promise<void> {
    await this.service.submit(res.locals.driverId as string);
    sendSuccess(res, undefined, DRIVER_ONBOARDING_MESSAGES.SUBMITTED_FOR_REVIEW);
  }
}
