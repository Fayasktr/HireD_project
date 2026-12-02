import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util';
import { completePassbookUploadSchema, documentTypeSchema, passbookUploadUrlSchema } from '../../../shared/driver-documents/index';
import { DRIVER_DETAILS_MESSAGES } from '../constants/driver-details.constants';
import {
  patchLocationSchema,
  patchOperationalDetailsSchema,
  patchVehicleSchema,
  updateLocationSchema,
  updateOperationalDetailsSchema,
  updateVehicleSchema,
} from '../../driver-onboarding/validations/driver-onboarding.validation';
import { IDriverDetailsService } from '../services/driver-details.service';
import { IDriverVehicleCapabilitiesService } from '../services/driver-vehicle-capabilities.service';
import { IDriverAccountSecurityService } from '../services/driver-account-security.service';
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
} from '../validations/driver-details.validation';

export class DriverDetailsController {
  constructor(
    private readonly service: IDriverDetailsService,
    private readonly vehicleCapabilities: IDriverVehicleCapabilitiesService,
    private readonly accountSecurity: IDriverAccountSecurityService,
  ) {}

  async getAddress(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getAddress(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.ADDRESS_RETRIEVED);
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    const dto = upsertDriverAddressSchema.parse(req.body);
    sendSuccess(res, await this.service.updateAddress(res.locals.driverId as string, dto), DRIVER_DETAILS_MESSAGES.ADDRESS_UPDATED);
  }

  async getPersonalInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getPersonalInfo(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.PERSONAL_INFO_RETRIEVED);
  }

  async getVehicleInfo(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getVehicleInfo(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.VEHICLE_INFO_RETRIEVED);
  }

  async getOperationalDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getOperationalDetails(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.OPERATIONAL_DETAILS_RETRIEVED);
  }

  async updateOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = updateOperationalDetailsSchema.parse(req.body);
    await this.service.updateOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.OPERATIONAL_DETAILS_UPDATED);
  }

  async patchOperationalDetails(req: Request, res: Response): Promise<void> {
    const dto = patchOperationalDetailsSchema.parse(req.body);
    await this.service.patchOperationalDetails(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.OPERATIONAL_DETAILS_UPDATED);
  }

  async getLocation(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getLocation(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.LOCATION_RETRIEVED);
  }

  async updateLocation(req: Request, res: Response): Promise<void> {
    const dto = updateLocationSchema.parse(req.body);
    await this.service.updateLocation(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.LOCATION_UPDATED);
  }

  async patchLocation(req: Request, res: Response): Promise<void> {
    const dto = patchLocationSchema.parse(req.body);
    await this.service.patchLocation(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.LOCATION_UPDATED);
  }

  async getVehicleCapabilities(_req: Request, res: Response): Promise<void> {
    const capabilities = await this.vehicleCapabilities.get(res.locals.driverId as string);
    sendSuccess(res, capabilities, DRIVER_DETAILS_MESSAGES.CAPABILITIES_RETRIEVED);
  }

  async updateVehicleCapabilities(req: Request, res: Response): Promise<void> {
    const dto = updateVehicleSchema.parse(req.body);
    await this.service.updateVehicleCapabilities(res.locals.driverId as string, dto);
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.CAPABILITIES_UPDATED);
  }

  async patchVehicleCapabilities(req: Request, res: Response): Promise<void> {
    await this.vehicleCapabilities.patch(
      res.locals.driverId as string,
      patchVehicleSchema.parse(req.body),
    );
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.CAPABILITIES_UPDATED);
  }

  async getBankDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getBankDetails(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.BANK_OK);
  }

  async updateBankDetails(req: Request, res: Response): Promise<void> {
    await this.service.updateBankDetails(res.locals.driverId as string, updateBankDetailsSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.BANK_UPDATED);
  }

  async requestProfilePictureUpload(req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.requestProfilePictureUpload(res.locals.driverId as string, requestProfilePictureUploadSchema.parse(req.body)), DRIVER_DETAILS_MESSAGES.PROFILE_PICTURE_URL_CREATED);
  }

  async completeProfilePictureUpload(req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.completeProfilePictureUpload(res.locals.driverId as string, completeProfilePictureUploadSchema.parse(req.body)), DRIVER_DETAILS_MESSAGES.PROFILE_PICTURE_UPDATED);
  }

  async requestPassbookUploadUrl(req: Request, res: Response): Promise<void> {
    const { contentType } = passbookUploadUrlSchema.parse(req.body);
    sendSuccess(res, await this.service.requestPassbookUploadUrl(res.locals.driverId as string, contentType), DRIVER_DETAILS_MESSAGES.PASSBOOK_URL_CREATED);
  }

  async completePassbookUpload(req: Request, res: Response): Promise<void> {
    await this.service.completePassbookUpload(res.locals.driverId as string, completePassbookUploadSchema.parse(req.body));
    sendSuccess(res, undefined, DRIVER_DETAILS_MESSAGES.PASSBOOK_UPDATED);
  }

  async getDocuments(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string), DRIVER_DETAILS_MESSAGES.DOCUMENTS_RETRIEVED);
  }

  async getDocument(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    sendSuccess(res, await this.service.getDocuments(res.locals.driverId as string, documentType), DRIVER_DETAILS_MESSAGES.DOCUMENT_RETRIEVED);
  }

  async requestDocumentUploadUrl(req: Request, res: Response): Promise<void> {
    const documentType = documentTypeSchema.parse(req.params.type);
    const dto = documentUploadUrlSchema.parse(req.body);
    sendSuccess(
      res,
      await this.service.requestDocumentUploadUrl(res.locals.driverId as string, { documentType, ...dto }),
      DRIVER_DETAILS_MESSAGES.UPLOAD_URL_CREATED,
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
      DRIVER_DETAILS_MESSAGES.DOCUMENT_SUBMITTED,
    );
  }

  async sendEmailUpdateOtp(req: Request, res: Response): Promise<void> {
    const { email } = sendEmailUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.sendEmailOtp(res.locals.driverId as string, email);
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.EMAIL_OTP_SENT);
  }

  async verifyEmailUpdateOtp(req: Request, res: Response): Promise<void> {
    const { email, otp } = verifyEmailUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.verifyEmailOtp(res.locals.driverId as string, email, otp);
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.EMAIL_VERIFIED);
  }

  async sendPhoneUpdateOtp(req: Request, res: Response): Promise<void> {
    const { phone } = sendPhoneUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.sendPhoneOtp(res.locals.driverId as string, phone);
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.PHONE_OTP_SENT);
  }

  async verifyPhoneUpdateOtp(req: Request, res: Response): Promise<void> {
    const { phone, otp } = verifyPhoneUpdateOtpSchema.parse(req.body);
    await this.accountSecurity.verifyPhoneOtp(res.locals.driverId as string, phone, otp);
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.PHONE_VERIFIED);
  }

  async changePassword(req: Request, res: Response): Promise<void> {
    const { currentPassword, newPassword } = changeDriverPasswordSchema.parse(req.body);
    await this.accountSecurity.changePassword(
      res.locals.driverId as string,
      currentPassword,
      newPassword,
    );
    sendSuccess(res, null, DRIVER_DETAILS_MESSAGES.PASSWORD_UPDATED);
  }
}
