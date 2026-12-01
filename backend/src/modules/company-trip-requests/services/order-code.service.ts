import { Prisma } from '@prisma/client';
import { OrderCodeConflictError } from '../../../shared/errors/app.error.js';
import { ICompanyTripRequestsRepository } from '../repositories/company-trip-requests.repository.js';
import { CompanyTripRequestEntity, CreateOrderRepoInput } from '../types/company-trip-requests.types.js';

export interface IOrderCodeGenerator {
  createWithUniqueCode(
    data: Omit<CreateOrderRepoInput, 'code'>,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity>;
}

/** Owns order-code generation and collision retries. */
export class OrderCodeService implements IOrderCodeGenerator {
  constructor(private readonly repository: ICompanyTripRequestsRepository) {}

  public async createWithUniqueCode(
    data: Omit<CreateOrderRepoInput, 'code'>,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.repository.create({
          ...data,
          code: await this.generateCode(tx),
        }, tx);
      } catch (error) {
        if (!(error instanceof OrderCodeConflictError) || attempt === 2) {
          throw error;
        }
      }
    }

    throw new OrderCodeConflictError();
  }

  private async generateCode(tx?: Prisma.TransactionClient): Promise<string> {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const prefix = `ORD-${yy}${mm}${dd}-`;
    const latestCode = await this.repository.findLatestCodeByPrefix(prefix, tx);
    let nextSequence = 1;

    if (latestCode) {
      const lastSequence = Number.parseInt(latestCode.split('-').at(-1) ?? '', 10);
      if (!Number.isNaN(lastSequence)) {
        nextSequence = lastSequence + 1;
      }
    }

    return `${prefix}${String(nextSequence).padStart(4, '0')}`;
  }
}
