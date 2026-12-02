import type { Request, Response } from 'express';
import { sendSuccess } from '@shared/utils/response.util';
import type { WorkTypeTemplatesService } from '../services/work-type-templates.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { WORK_TYPE_TEMPLATES_MESSAGES } from '../constants/work-type-templates.constants';
import type {
  CreateWorkTypeTemplateDto,
  UpdateWorkTypeTemplateDto,
} from '../types/work-type-templates.types';

export class WorkTypeTemplatesController {
  constructor(private readonly service: WorkTypeTemplatesService) {}

  async listForStaff(_req: Request, res: Response): Promise<void> {
    const templates = await this.service.listForStaff();
    sendSuccess(res, { templates }, WORK_TYPE_TEMPLATES_MESSAGES.RETRIEVED);
  }

  async listForCompany(_req: Request, res: Response): Promise<void> {
    const templates = await this.service.listForCompany();
    sendSuccess(res, { templates }, WORK_TYPE_TEMPLATES_MESSAGES.RETRIEVED);
  }

  async create(req: Request, res: Response): Promise<void> {
    const template = await this.service.create(req.body as CreateWorkTypeTemplateDto);
    sendSuccess(res, { template }, WORK_TYPE_TEMPLATES_MESSAGES.CREATED, HTTP_STATUS.CREATED);
  }

  async update(req: Request, res: Response): Promise<void> {
    const template = await this.service.update(req.params.id, req.body as UpdateWorkTypeTemplateDto);
    sendSuccess(res, { template }, WORK_TYPE_TEMPLATES_MESSAGES.UPDATED);
  }

  async setStatus(req: Request, res: Response): Promise<void> {
    const { isActive } = req.body as { isActive: boolean };
    const template = await this.service.setStatus(req.params.id, isActive);
    sendSuccess(res, { template }, WORK_TYPE_TEMPLATES_MESSAGES.STATUS_UPDATED);
  }
}
