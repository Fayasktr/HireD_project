import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { SupportContactService } from '../services/support-contact.service.js';
import type { SupportContactInput } from '../validations/support-contact.validation.js';

export class SupportContactController {
  constructor(private readonly service: SupportContactService) {}

  async getDriverSupportContact(_req: Request, res: Response): Promise<void> {
    res.status(200).json({
      success: true,
      message: 'OK',
      data: await this.service.get(),
      timestamp: new Date().toISOString(),
    });
  }

  async getAdminSupportContact(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.get(), 'Support contacts retrieved');
  }

  async updateAdminSupportContact(req: Request, res: Response): Promise<void> {
    const contact = req.body as SupportContactInput;
    sendSuccess(res, await this.service.update(contact), 'Support contacts updated');
  }

  async getLegacySupportContact(_req: Request, res: Response): Promise<void> {
    const { phone, email } = await this.service.get();
    res.status(200).json({ phone, email });
  }
}
