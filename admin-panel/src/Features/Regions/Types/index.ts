export interface Region {
  id: string
  name: string
  code: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface ListRegionsQuery {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
}

export interface RegionListResponse {
  items: Region[]
  page: number
  limit: number
  total: number
}

export interface CreateRegionPayload {
  name: string
  code?: string
  isActive?: boolean
}

export interface UpdateRegionPayload {
  name?: string
  code?: string
  isActive?: boolean
}
