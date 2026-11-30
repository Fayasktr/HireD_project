import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  CreateWorkTypeTemplateDto,
  UpdateWorkTypeTemplateDto,
  WorkTypeChecklistItem,
  WorkTypeTemplateRecord,
} from '../types/work-type-templates.types.js';

export interface IWorkTypeTemplatesRepository {
  listAll(): Promise<WorkTypeTemplateRecord[]>;
  listActive(): Promise<WorkTypeTemplateRecord[]>;
  findById(id: string): Promise<WorkTypeTemplateRecord | null>;
  findByName(name: string): Promise<WorkTypeTemplateRecord | null>;
  findActiveByName(name: string): Promise<WorkTypeTemplateRecord | null>;
  create(dto: CreateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord>;
  update(id: string, dto: UpdateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord>;
  setStatus(id: string, isActive: boolean): Promise<WorkTypeTemplateRecord>;
}

function mapTemplate(row: {
  id: string;
  name: string;
  description: string | null;
  checklistItems: Prisma.JsonValue;
  otpRequired: boolean;
  yardRuleRequired: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): WorkTypeTemplateRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    checklistItems: Array.isArray(row.checklistItems)
      ? (row.checklistItems as unknown as WorkTypeChecklistItem[])
      : [],
    otpRequired: row.otpRequired,
    yardRuleRequired: row.yardRuleRequired,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaWorkTypeTemplatesRepository implements IWorkTypeTemplatesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listAll(): Promise<WorkTypeTemplateRecord[]> {
    const rows = await this.prisma.workTypeTemplate.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    return rows.map(mapTemplate);
  }

  async listActive(): Promise<WorkTypeTemplateRecord[]> {
    const rows = await this.prisma.workTypeTemplate.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return rows.map(mapTemplate);
  }

  async findById(id: string): Promise<WorkTypeTemplateRecord | null> {
    const row = await this.prisma.workTypeTemplate.findUnique({ where: { id } });
    return row ? mapTemplate(row) : null;
  }

  async findByName(name: string): Promise<WorkTypeTemplateRecord | null> {
    const row = await this.prisma.workTypeTemplate.findFirst({
      where: { name: { equals: name.trim(), mode: 'insensitive' } },
    });
    return row ? mapTemplate(row) : null;
  }

  async findActiveByName(name: string): Promise<WorkTypeTemplateRecord | null> {
    const row = await this.prisma.workTypeTemplate.findFirst({
      where: { name: { equals: name.trim(), mode: 'insensitive' }, isActive: true },
    });
    return row ? mapTemplate(row) : null;
  }

  async create(dto: CreateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord> {
    const row = await this.prisma.workTypeTemplate.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        checklistItems: dto.checklistItems as unknown as Prisma.InputJsonValue,
        otpRequired: dto.otpRequired,
        yardRuleRequired: dto.yardRuleRequired,
      },
    });
    return mapTemplate(row);
  }

  async update(id: string, dto: UpdateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord> {
    const row = await this.prisma.workTypeTemplate.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.description !== undefined && { description: dto.description?.trim() || null }),
        ...(dto.checklistItems !== undefined && {
          checklistItems: dto.checklistItems as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.otpRequired !== undefined && { otpRequired: dto.otpRequired }),
        ...(dto.yardRuleRequired !== undefined && { yardRuleRequired: dto.yardRuleRequired }),
      },
    });
    return mapTemplate(row);
  }

  async setStatus(id: string, isActive: boolean): Promise<WorkTypeTemplateRecord> {
    const row = await this.prisma.workTypeTemplate.update({
      where: { id },
      data: { isActive },
    });
    return mapTemplate(row);
  }
}
