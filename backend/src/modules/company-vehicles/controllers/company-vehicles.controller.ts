import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { ICompanyVehiclesService } from '../services/company-vehicles.service.js';
import { CreateCompanyVehicleDto, ListCompanyVehiclesQuery, UpdateCompanyVehicleDto } from '../types/company-vehicles.types.js';

export class CompanyVehiclesController {
  constructor(private readonly service: ICompanyVehiclesService) {}

  async create(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    const vehicle = await this.service.create(companyId, req.body as CreateCompanyVehicleDto);
    sendSuccess(res, { vehicle }, 'Vehicle added successfully.', 201);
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
    }, 'Vehicles retrieved successfully.');
  }

  async update(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    const vehicle = await this.service.update(companyId, req.params.id, req.body as UpdateCompanyVehicleDto);
    sendSuccess(res, { vehicle }, 'Vehicle updated successfully.');
  }

  async delete(req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');
    await this.service.delete(companyId, req.params.id);
    sendSuccess(res, undefined, 'Vehicle deleted successfully.');
  }
}
