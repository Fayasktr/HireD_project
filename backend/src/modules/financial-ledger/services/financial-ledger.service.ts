import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { LedgerReader, LedgerScope } from '../repositories/financial-ledger.repository.js';
import { LedgerQuery } from '../validations/financial-ledger.validation.js';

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
