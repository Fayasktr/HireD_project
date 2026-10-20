import { ConflictError } from '../../../shared/errors/app.error.js';
import { ICompanyVehiclesRepository } from '../repositories/company-vehicles.repository.js';
import { CompanyVehicleRecord, CreateCompanyVehicleDto, ListCompanyVehiclesQuery } from '../types/company-vehicles.types.js';

export class CompanyVehiclesService {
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
