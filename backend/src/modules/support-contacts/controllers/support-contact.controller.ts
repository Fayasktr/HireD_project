import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { SupportContactService } from '../services/support-contact.service.js';
import type { SupportContactInput } from '../validations/support-contact.validation.js';

export class SupportContactController {
  constructor(private readonly service: SupportContactService) {}

  async getPublicSupportContact(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      message: 'OK',
      data: await this.service.get(),
      timestamp: new Date().toISOString(),
    });
  }

  async getDriverSupportContacts(req: Request, res: Response): Promise<void> {
    const driverId = String(res.locals.driverId ?? '');
    const regionId = typeof req.query.regionId === 'string' ? req.query.regionId : undefined;
    sendSuccess(res, await this.service.getForDriver(driverId, regionId), 'Support contacts retrieved');
  }

  async updateAdminSupportContact(req: Request, res: Response): Promise<void> {
    const contact = req.body as SupportContactInput;
    sendSuccess(res, await this.service.update(contact), 'Support contacts updated');
  }
}
