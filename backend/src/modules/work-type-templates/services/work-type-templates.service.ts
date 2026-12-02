import { ConflictError, NotFoundError } from '@/shared/errors/app.error.js';
import type { IWorkTypeTemplatesRepository } from '../repositories/work-type-templates.repository.js';
import type {
  CreateWorkTypeTemplateDto,
  UpdateWorkTypeTemplateDto,
  WorkTypeTemplateRecord,
} from '../types/work-type-templates.types.js';

export class WorkTypeTemplatesService {
  constructor(private readonly repository: IWorkTypeTemplatesRepository) {}

  listForStaff(): Promise<WorkTypeTemplateRecord[]> {
    return this.repository.listAll();
  }

  listForCompany(): Promise<WorkTypeTemplateRecord[]> {
    return this.repository.listActive();
  }

  findActiveByName(name: string): Promise<WorkTypeTemplateRecord | null> {
    return this.repository.findActiveByName(name);
  }

  async create(dto: CreateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord> {
    const existing = await this.repository.findByName(dto.name);
    if (existing) {
      throw new ConflictError(`Work type template "${dto.name.trim()}" already exists`);
    }
    return this.repository.create(dto);
  }

  async update(id: string, dto: UpdateWorkTypeTemplateDto): Promise<WorkTypeTemplateRecord> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError('WorkTypeTemplate', id);
    }
    if (dto.name !== undefined && dto.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.repository.findByName(dto.name);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(`Work type template "${dto.name.trim()}" already exists`);
      }
    }
    return this.repository.update(id, dto);
  }

  async setStatus(id: string, isActive: boolean): Promise<WorkTypeTemplateRecord> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError('WorkTypeTemplate', id);
    }
    return this.repository.setStatus(id, isActive);
  }
}
