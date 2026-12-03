import { UnauthorizedError } from '../../../shared/errors/app.error';
import { LedgerReader, LedgerScope } from '../repositories/financial-ledger.repository';
import { LedgerQuery } from '../validations/financial-ledger.validation';

export class FinancialLedgerService {
  constructor(private readonly repository: LedgerReader) {}
  listForAdmin(query: LedgerQuery) {
    return this.repository.list(query, { partyType: query.partyType, partyId: query.partyId }, true);
  }
  listForTenant(query: LedgerQuery, type: 'DRIVER' | 'COMPANY', partyId?: string) {
    if (!partyId) throw new UnauthorizedError();
    const scope: LedgerScope = { partyType: type, partyId };
    return this.repository.list(query, scope, false);
  }
}
