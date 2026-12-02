import { BadRequestError, DuplicateError, NotFoundError } from '../../../shared/errors/app.error.js';
import {
  CreateRegionDto,
  IPublicRegionService,
  IRegionRepository,
  IRegionService,
  ListPublicRegionsQuery,
  ListRegionsQuery,
  PublicRegionListResponse,
  PublicRegionResponse,
  RegionListResponse,
  RegionRecord,
  RegionResponse,
  UpdateRegionDto,
} from '../types/region.types.js';

export class RegionService implements IRegionService, IPublicRegionService {
  constructor(private readonly repository: IRegionRepository) {}

  private present(region: RegionRecord): RegionResponse {
    return {
      id: region.id,
      name: region.name,
      code: region.code,
      isActive: region.isActive,
      createdAt: region.createdAt.toISOString(),
      updatedAt: region.updatedAt.toISOString(),
    };
  }

  private presentPublic(region: RegionRecord): PublicRegionResponse {
    return {
      id: region.id,
      name: region.name,
      code: region.code,
    };
  }

  async listRegions(query: ListRegionsQuery): Promise<RegionListResponse> {
    const { items, total } = await this.repository.findAndCount(query);
    return {
      items: items.map((item) => this.present(item)),
      page: query.page,
      limit: query.limit,
      total,
    };
  }

  async listPublicRegions(query: ListPublicRegionsQuery): Promise<PublicRegionListResponse> {
    // restrict public listings to active regions
    const { items, total } = await this.repository.findAndCount({
      ...query,
      isActive: true,
    });
    return {
      items: items.map((item) => this.presentPublic(item)),
      page: query.page,
      limit: query.limit,
      total,
    };
  }

  async getRegionById(id: string): Promise<RegionResponse> {
    const region = await this.repository.findById(id);
    if (!region) {
      throw new NotFoundError('Region', id);
    }
    return this.present(region);
  }

  async getPublicRegionById(id: string): Promise<PublicRegionResponse> {
    const region = await this.repository.findById(id);
    if (!region || !region.isActive) {
      throw new NotFoundError('Region', id);
    }
    return this.presentPublic(region);
  }

  async createRegion(input: CreateRegionDto): Promise<RegionResponse> {
    const name = input.name.trim();
    const code =
      input.code && input.code.trim().length > 0
        ? input.code.trim().toUpperCase()
        : name
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 32);

    const existingByName = await this.repository.findByName(name);
    if (existingByName) {
      throw new DuplicateError('Region', 'name', name);
    }

    const existingByCode = await this.repository.findByCode(code);
    if (existingByCode) {
      throw new DuplicateError('Region', 'code', code);
    }

    const created = await this.repository.create({
      name,
      code,
      isActive: input.isActive ?? true,
    });
    return this.present(created);
  }

  async updateRegion(id: string, input: UpdateRegionDto): Promise<RegionResponse> {
    if (input.name === undefined && input.code === undefined && input.isActive === undefined) {
      throw new BadRequestError('At least one editable field must be provided.');
    }

    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError('Region', id);
    }

    const updates: UpdateRegionDto = {};

    if (input.name !== undefined) {
      const name = input.name.trim();
      const conflict = await this.repository.findByName(name);
      if (conflict && conflict.id !== id) {
        throw new DuplicateError('Region', 'name', name);
      }
      updates.name = name;
    }

    if (input.code !== undefined) {
      const code = input.code.trim().toUpperCase();
      const conflict = await this.repository.findByCode(code);
      if (conflict && conflict.id !== id) {
        throw new DuplicateError('Region', 'code', code);
      }
      updates.code = code;
    }

    if (input.isActive !== undefined) {
      updates.isActive = input.isActive;
    }

    const updated = await this.repository.update(id, updates);
    return this.present(updated);
  }
}
