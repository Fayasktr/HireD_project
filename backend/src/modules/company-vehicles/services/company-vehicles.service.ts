import { ConflictError } from '../../../shared/errors/app.error.js';
import { ICompanyVehiclesRepository } from '../repositories/company-vehicles.repository.js';
import { CompanyVehicleRecord, CreateCompanyVehicleDto } from '../types/company-vehicles.types.js';

export class CompanyVehiclesService {
  constructor(private readonly repository: ICompanyVehiclesRepository) {}

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    try {
      return await this.repository.create(companyId, vehicle);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictError('A vehicle with this registration number already exists');
      }
      throw error;
    }
  }
}
