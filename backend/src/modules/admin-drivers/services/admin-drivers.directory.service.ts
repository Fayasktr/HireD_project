import {
  DriverDirectoryQueryDto,
  DriverDirectoryResponseDto,
  DriverOnboardingDirectoryResponseDto,
  IAdminDriversRepository,
  OnboardingDirectoryQueryDto,
} from '../types/admin-drivers.types.js';
import { logger } from '@/shared/utils/logger.util.js';

export interface DirectoryServiceHost {
  readonly repository: IAdminDriversRepository;
  getDriversDirectory(query: DriverDirectoryQueryDto): Promise<DriverDirectoryResponseDto>;
}

// fetch onboarding directory
export async function fetchOnboardingDirectory(
  host: DirectoryServiceHost,
  query: OnboardingDirectoryQueryDto
): Promise<DriverOnboardingDirectoryResponseDto> {
  const directory = await host.getDriversDirectory({
    page: query.page,
    limit: query.limit,
    status: query.status,
    verificationStage: query.verificationStage,
    search: query.search,
    zone: query.zone,
    regionId: query.regionId,
    regionIds: query.regionIds,
    region: query.region,
    regions: query.regions,
    onboardingQueue: true,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const drivers = directory.drivers.map(
    ({
      vehicleType: _vehicleType,
      vehicleNumber: _vehicleNumber,
      vehicleModel: _vehicleModel,
      documents,
      fleetStats: _fleetStats,
      ...driver
    }) => ({
      ...driver,
      documents: (documents ?? []).map(({ id, documentType, side, status, rejectionReason }) => ({
        id,
        documentType,
        side,
        status,
        rejectionReason,
      })),
    })
  );
  return {
    drivers,
    pagination: directory.pagination,
    summary: directory.summary,
  };
}

// fetch general drivers directory
export async function fetchDriversDirectory(
  repository: IAdminDriversRepository,
  query: DriverDirectoryQueryDto
): Promise<DriverDirectoryResponseDto> {
  const { drivers, total, summary } = await repository.findDriversDirectory(query);

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const hasNextPage = query.page < totalPages;
  const hasPrevPage = query.page > 1 && totalPages > 0;

  logger.info(
    {
      page: query.page,
      limit: query.limit,
      totalDriversFound: total,
      returnedCount: drivers.length,
      statusFilter: query.status ?? 'ALL',
      hasSearch: Boolean(query.search),
    },
    'Admin driver directory query executed successfully'
  );

  return {
    drivers,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage,
      hasPrevPage,
    },
    summary,
  };
}
