import { Prisma, PrismaClient } from '@prisma/client';
import { DuplicateError } from '../../../shared/errors/app.error.js';
import {
  IRegionRepository,
  ListRegionsQuery,
  RegionRecord,
  UpdateRegionDto,
} from '../types/region.types.js';

export class PrismaRegionRepository implements IRegionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<RegionRecord | null> {
    return this.prisma.region.findUnique({ where: { id } });
  }

  async findByName(name: string): Promise<RegionRecord | null> {
    return this.prisma.region.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
  }

  async findByCode(code: string): Promise<RegionRecord | null> {
    return this.prisma.region.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
    });
  }

  async findAndCount(query: ListRegionsQuery): Promise<{ items: RegionRecord[]; total: number }> {
    const where: Prisma.RegionWhereInput = {
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.region.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        // Name order keeps staff and public dropdowns predictable.
        orderBy: { name: 'asc' },
      }),
      this.prisma.region.count({ where }),
    ]);

    return { items, total };
  }

  async create(input: { name: string; code: string; isActive: boolean }): Promise<RegionRecord> {
    try {
      return await this.prisma.region.create({
        data: {
          name: input.name,
          code: input.code,
          isActive: input.isActive,
        },
      });
    } catch (error) {
      this.handleUniqueError(error, input);
      throw error;
    }
  }

  async update(id: string, input: UpdateRegionDto): Promise<RegionRecord> {
    try {
      return await this.prisma.region.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
    } catch (error) {
      this.handleUniqueError(error, input);
      throw error;
    }
  }

  private handleUniqueError(error: unknown, input: { name?: string; code?: string }): void {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return;
    }
    const targets = Array.isArray(error.meta?.target) ? error.meta.target : [];
    if (targets.includes('code')) {
      throw new DuplicateError('Region', 'code', input.code ?? '');
    }
    if (targets.includes('name')) {
      throw new DuplicateError('Region', 'name', input.name ?? '');
    }
  }
}
