import { Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import {
  completePassbookUploadSchema,
  documentTypeSchema,
  passbookUploadUrlSchema,
} from '@/shared/driver-documents/passbook.validation.js';
import {
  patchLocationSchema,
  patchOperationalDetailsSchema,
  patchVehicleSchema,
  updateLocationSchema,
  updateOperationalDetailsSchema,
  updateVehicleSchema,
} from '@/modules/driver-onboarding/validations/driver-onboarding.validation.js';
import { IDriverDetailsService } from '../services/driver-details.service.js';
import { IDriverVehicleCapabilitiesService } from '../services/driver-vehicle-capabilities.service.js';
import { IDriverAccountSecurityService } from '../services/driver-account-security.service.js';
import {
  changeDriverPasswordSchema,
  completeDocumentUploadSchema,
  completeProfilePictureUploadSchema,
  documentUploadUrlSchema,
  requestProfilePictureUploadSchema,
  sendEmailUpdateOtpSchema,
  sendPhoneUpdateOtpSchema,
  updateBankDetailsSchema,
  upsertDriverAddressSchema,
  verifyEmailUpdateOtpSchema,
  verifyPhoneUpdateOtpSchema,
} from '../validations/driver-details.validation.js';

export class DriverDetailsController {
  constructor(
    private readonly service: IDriverDetailsService,
    private readonly vehicleCapabilities: IDriverVehicleCapabilitiesService,
    private readonly accountSecurity: IDriverAccountSecurityService,
  ) {}

  async getAddress(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getAddress(res.locals.driverId as string), 'Residential address retrieved');
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    const dto = upsertDriverAddressSchema.parse(req.body);
    sendSuccess(res, await this.service.updateAddress(res.locals.driverId as string, dto), 'Residential address updated');
  }

  async getPersonalInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getPersonalInfo(res.locals.driverId as string), 'Driver personal information retrieved');
  }

  async getVehicleInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getVehicleInfo(res.locals.driverId as string), 'Driver vehicle information retrieved');
  }

  async getOperationalDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getOperationalDetails(res.locals.driverId as string), 'Operational details retrieved');
  }

  async updateOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = updateOperationalDetailsSchema.parse(req.body);
    await this.service.updateOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Operational details updated');
  }

  async patchOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = patchOperationalDetailsSchema.parse(req.body);
    await this.service.patchOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Operational details updated');
  }

  async getLocation(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getLocation(res.locals.driverId as string), 'Driver service location retrieved');
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    const dto = updateLocationSchema.parse(req.body);
    await this.service.updateLocation(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Driver service location updated');
  }

  async patchLocation(req: Request, res: Response): Promise<void> {
    const dto = patchLocationSchema.parse(req.body);
    await this.service.patchLocation(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Driver service location updated');
  }

  async getVehicleCapabilities(_req: Request, res: Response): Promise<void> {
    const capabilities = await this.vehicleCapabilities.get(res.locals.driverId as string);
    sendSuccess(res, capabilities, 'Vehicle capabilities retrieved');
  }

  async updateVehicleCapabilities(req: Request, res: Response): Promise<void> {
    const dto = updateVehicleSchema.parse(req.body);
    await this.service.updateVehicleCapabilities(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, 'Vehicle capabilities updated');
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

  async requestDocumentUploadUrl(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = documentUploadUrlSchema.parse(req.body);
    sendSuccess(
      res,
      await this.service.requestDocumentUploadUrl(res.locals.driverId as string, { documentType, ...dto }),
      'Upload URL created',
    );
  }

  async completeDocumentUpload(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = completeDocumentUploadSchema.parse(req.body);
    const result = await this.service.completeDocumentUpload(res.locals.driverId as string, {
      documentType,
      ...dto,
    });
    sendSuccess(
      res,
      result,
      'Document submitted successfully. Please wait for admin verification.',
    );
  }

  async sendEmailUpdateOtp(req: Request, res: Response): Promise<void> {
    const { email } = sendEmailUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.sendEmailOtp(res.locals.driverId as string, email);
    sendSuccess(res, null, 'OTP sent to email');
  }

  async verifyEmailUpdateOtp(req: Request, res: Response): Promise<void> {
    const { email, otp } = verifyEmailUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.verifyEmailOtp(res.locals.driverId as string, email, otp);
    sendSuccess(res, null, 'Email verified successfully');
  }

  async sendPhoneUpdateOtp(req: Request, res: Response): Promise<void> {
    const { phone } = sendPhoneUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.sendPhoneOtp(res.locals.driverId as string, phone);
    sendSuccess(res, null, 'OTP sent to phone');
  }

  async verifyPhoneUpdateOtp(req: Request, res: Response): Promise<void> {
    const { phone, otp } = verifyPhoneUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.verifyPhoneOtp(res.locals.driverId as string, phone, otp);
    sendSuccess(res, null, 'Phone verified successfully');
  }

  async changePassword(req: Request, res: Response): Promise<void> {
    const { currentPassword, newPassword } = changeDriverPasswordSchema.parse(req.body);
    await this.accountSecurity.changePassword(
      res.locals.driverId as string,
      currentPassword,
      newPassword,
    );
    sendSuccess(res, null, 'Password updated successfully');
  }
}
