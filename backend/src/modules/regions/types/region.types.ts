export interface RegionRecord {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RegionResponse {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRegionResponse {
  id: string;
  name: string;
  code: string;
}

export interface ListRegionsQuery {
  page: number;
  limit: number;
  search?: string;
  isActive?: boolean;
}

export interface ListPublicRegionsQuery {
  page: number;
  limit: number;
  search?: string;
}

export interface RegionListResponse {
  items: RegionResponse[];
  page: number;
  limit: number;
  total: number;
}

export interface PublicRegionListResponse {
  items: PublicRegionResponse[];
  page: number;
  limit: number;
  total: number;
}

export interface CreateRegionDto {
  name: string;
  code?: string;
  isActive?: boolean;
}

export interface UpdateRegionDto {
  name?: string;
  code?: string;
  isActive?: boolean;
}

export interface IRegionRepository {
  findById(id: string): Promise<RegionRecord | null>;
  findByName(name: string): Promise<RegionRecord | null>;
  findByCode(code: string): Promise<RegionRecord | null>;
  findAndCount(query: ListRegionsQuery): Promise<{ items: RegionRecord[]; total: number }>;
  create(input: { name: string; code: string; isActive: boolean }): Promise<RegionRecord>;
  update(id: string, input: UpdateRegionDto): Promise<RegionRecord>;
}

export interface IRegionService {
  listRegions(query: ListRegionsQuery): Promise<RegionListResponse>;
  getRegionById(id: string): Promise<RegionResponse>;
  createRegion(input: CreateRegionDto): Promise<RegionResponse>;
  updateRegion(id: string, input: UpdateRegionDto): Promise<RegionResponse>;
}

export interface IPublicRegionService {
  listPublicRegions(query: ListPublicRegionsQuery): Promise<PublicRegionListResponse>;
  getPublicRegionById(id: string): Promise<PublicRegionResponse>;
}
