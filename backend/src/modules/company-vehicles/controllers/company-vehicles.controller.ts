import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error';
import { sendSuccess } from '../../../shared/utils/response.util';
import { ICompanyVehiclesService } from '../services/company-vehicles.service';
import { CreateCompanyVehicleDto, ListCompanyVehiclesQuery, UpdateCompanyVehicleDto } from '../types/company-vehicles.types';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { COMPANY_VEHICLES_MESSAGES } from '../constants/company-vehicles.constants';

export class CompanyVehiclesController {
  constructor(private readonly service: ICompanyVehiclesService) {}

  async create(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    const vehicle = await this.service.create(companyId, req.body as CreateCompanyVehicleDto);
    sendSuccess(res, { vehicle }, COMPANY_VEHICLES_MESSAGES.CREATED, HTTP_STATUS.CREATED);
  }

  async list(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    const result = await this.service.list(companyId, req.query as ListCompanyVehiclesQuery);
    sendSuccess(res, {
      vehicles: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    }, COMPANY_VEHICLES_MESSAGES.RETRIEVED);
  }

  async update(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    const vehicle = await this.service.update(companyId, req.params.id, req.body as UpdateCompanyVehicleDto);
    sendSuccess(res, { vehicle }, COMPANY_VEHICLES_MESSAGES.UPDATED);
  }

  async delete(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    await this.service.delete(companyId, req.params.id);
    sendSuccess(res, undefined, COMPANY_VEHICLES_MESSAGES.DELETED);
  }
}
