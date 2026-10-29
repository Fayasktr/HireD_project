import { ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { ICompanyVehiclesRepository } from '../repositories/company-vehicles.repository.js';
import { CompanyVehicleRecord, CreateCompanyVehicleDto, ListCompanyVehiclesQuery, UpdateCompanyVehicleDto } from '../types/company-vehicles.types.js';

export interface ICompanyVehiclesService {
  create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord>;
  update(companyId: string, id: string, vehicle: UpdateCompanyVehicleDto): Promise<CompanyVehicleRecord>;
  delete(companyId: string, id: string): Promise<void>;
  list(companyId: string, query: ListCompanyVehiclesQuery): Promise<{
    items: CompanyVehicleRecord[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>;
}

export class CompanyVehiclesService implements ICompanyVehiclesService {
  constructor(private readonly repository: ICompanyVehiclesRepository) {}

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    try {
      return await this.repository.create(companyId, vehicle);
    } catch (error: any) {
      if (error?.code === 'P2002' || error?.meta?.code === '23505') {
        throw new ConflictError('A vehicle with this registration number already exists');
      }
      throw error;
    }
  }

  async update(companyId: string, id: string, vehicle: UpdateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    try {
      const updated = await this.repository.update(companyId, id, vehicle);
      if (!updated) throw new NotFoundError('Vehicle', id);
      return updated;
    } catch (error: any) {
      if (error?.code === 'P2002' || error?.meta?.code === '23505') {
        throw new ConflictError('A vehicle with this registration number already exists');
      }
      throw error;
    }
  }

  async delete(companyId: string, id: string): Promise<void> {
    const result = await this.repository.softDelete(companyId, id);
    if (result === 'active_trip') {
      throw new ConflictError('Vehicle cannot be deleted while it has an assigned or ongoing trip');
    }
    if (result === 'not_found') throw new NotFoundError('Vehicle', id);
  }

  async list(companyId: string, query: ListCompanyVehiclesQuery): Promise<{
    items: CompanyVehicleRecord[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.repository.findByCompanyId(companyId, query);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  }
}
