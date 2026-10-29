import { Prisma } from '@prisma/client';
import { ConflictError } from '../../../shared/errors/app.error.js';

export function rethrowLedgerConflict(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
    throw new ConflictError('Financial operation conflicted with another request. Refresh and try again.');
  }
  throw error;
}
