// ==============================================================================
// Shared Common Types & DTO Definitions
// ==============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  status?: string;
  statusCode?: number;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
