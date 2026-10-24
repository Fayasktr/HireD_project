import { ICompanyDashboardRepository } from '../repositories/company-dashboard.repository.js';
import { CompanyBadgeCounts } from '../types/company-dashboard.types.js';

export interface ICompanyDashboardService {
  getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts>;
}

export class CompanyDashboardService implements ICompanyDashboardService {
  constructor(private readonly repository: ICompanyDashboardRepository) {}

  async getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts> {
    return this.repository.getBadgeCounts(companyId);
  }
}
