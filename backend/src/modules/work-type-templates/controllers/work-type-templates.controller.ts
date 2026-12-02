import type { Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import type { WorkTypeTemplatesService } from '../services/work-type-templates.service.js';
import type {
  CreateWorkTypeTemplateDto,
  UpdateWorkTypeTemplateDto,
} from '../types/work-type-templates.types.js';

export class WorkTypeTemplatesController {
  constructor(private readonly service: WorkTypeTemplatesService) {}

  async listForStaff(_req: Request, res: Response): Promise<void> {
    const templates = await this.service.listForStaff();
    sendSuccess(res, { templates }, 'Work type templates retrieved');
  }

  async listForCompany(_req: Request, res: Response): Promise<void> {
    const templates = await this.service.listForCompany();
    sendSuccess(res, { templates }, 'Work type templates retrieved');
  }

  async create(req: Request, res: Response): Promise<void> {
    const template = await this.service.create(req.body as CreateWorkTypeTemplateDto);
    sendSuccess(res, { template }, 'Work type template created', 201);
  }

  async update(req: Request, res: Response): Promise<void> {
    const template = await this.service.update(req.params.id, req.body as UpdateWorkTypeTemplateDto);
    sendSuccess(res, { template }, 'Work type template updated');
  }

  async setStatus(req: Request, res: Response): Promise<void> {
    const { isActive } = req.body as { isActive: boolean };
    const template = await this.service.setStatus(req.params.id, isActive);
    sendSuccess(res, { template }, 'Work type template status updated');
  }
}
