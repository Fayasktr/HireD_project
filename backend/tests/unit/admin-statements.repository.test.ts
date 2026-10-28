import { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PrismaAdminStatementsRepository } from '../../src/modules/admin-statements/repositories/admin-statements.repository.js';

describe('Normalized statement relations', () => {
  it.each([null, { userId: 'admin-id', user: { email: 'admin@example.com' } }])(
    'reads a statement with creator %j',
    async (creatorAdmin) => {
      const statement = {
        id: 'statement-id',
        creatorAdminId: creatorAdmin?.userId ?? null,
        creatorAdmin,
        company: {
          id: 'company-id', companyName: 'Example', contactPerson: 'Contact',
          user: { email: 'company@example.com', phone: '+919876543210' },
        },
        lineItems: [],
      };
      const prisma = {
        statement: { findUnique: vi.fn().mockResolvedValue(statement) },
      } as unknown as PrismaClient;
      const result = await new PrismaAdminStatementsRepository(prisma).findById(statement.id);
      expect(result?.creatorAdmin).toEqual(creatorAdmin
        ? { id: creatorAdmin.userId, email: creatorAdmin.user.email }
        : null);
      expect(result?.company.contactEmail).toBe('company@example.com');
    },
  );
});
