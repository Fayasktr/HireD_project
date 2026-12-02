// ==============================================================================
// Repository Pattern: Generic Base Repository Contracts & Prisma Adapter
// Enforces Dependency Inversion Principle (DIP) and Open/Closed Principle (OCP)
// ==============================================================================

import { PrismaClient, Prisma } from '@prisma/client';
import { DuplicateError, NotFoundError } from '@/shared/errors/app.error.js';

export interface IBaseRepository<T, ID = string> {
  findById(id: ID): Promise<T | null>;
  findAll(filter?: Record<string, unknown>): Promise<T[]>;
  create(item: Partial<T>): Promise<T>;
  update(id: ID, item: Partial<T>): Promise<T>;
  delete(id: ID): Promise<boolean>;
  exists(id: ID): Promise<boolean>;
}

export abstract class BasePrismaRepository<T, ID = string> implements IBaseRepository<T, ID> {
  protected constructor(
    protected readonly prisma: PrismaClient,
    protected readonly entityName: string
  ) {}

  /**
   * Translates database-specific Prisma record into a clean domain model.
   * Completely encapsulates Prisma data structures from higher layers.
   */
  protected abstract toDomain(raw: unknown): T;

  public abstract findById(id: ID): Promise<T | null>;
  public abstract findAll(filter?: Record<string, unknown>): Promise<T[]>;
  public abstract create(item: Partial<T>): Promise<T>;
  public abstract update(id: ID, item: Partial<T>): Promise<T>;
  public abstract delete(id: ID): Promise<boolean>;
  public abstract exists(id: ID): Promise<boolean>;

  /**
   * Translates Prisma client errors into application domain errors.
   */
  protected handleError(error: unknown, identifier?: string | number): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        const target = (error.meta?.target as string[])?.join(', ') || 'field';
        throw new DuplicateError(this.entityName, target, 'unique constraint violated');
      }
      if (error.code === 'P2025') {
        throw new NotFoundError(this.entityName, identifier ?? 'unknown');
      }
    }
    throw error;
  }
}
