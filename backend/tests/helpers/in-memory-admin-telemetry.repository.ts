/**
 * ==============================================================================
 * In-Memory Admin Telemetry Repository Helper
 * File: in-memory-admin-telemetry.repository.ts
 * Facilitates high-speed, isolated unit & integration testing without DB overhead
 * ==============================================================================
 */

import {
  IAdminTelemetryRepository,
  LiveTripDelayInput,
  LiveTripRecord,
  LiveTripsQueryDto,
} from '../../src/modules/admin-telemetry/types/admin-telemetry.types.js';

export class InMemoryAdminTelemetryRepository implements IAdminTelemetryRepository {
  public store = new Map<string, LiveTripRecord>();

  /**
   * Clears all stored records
   */
  public clear(): void {
    this.store.clear();
  }

  /**
   * Seeds an array of live trip records
   */
  public seedTrips(records: LiveTripRecord[]): void {
    for (const record of records) {
      this.store.set(record.id, record);
    }
  }

  /**
   * Adds or updates a single record
   */
  public addTrip(record: LiveTripRecord): void {
    this.store.set(record.id, record);
  }

  /**
   * Retrieves active live trips matching query filters
   */
  public async findLiveTrips(query: LiveTripsQueryDto): Promise<{
    records: LiveTripRecord[];
    total: number;
    summary: { totalOngoing: number; totalAssigned: number; totalWithConcerns: number };
    delayInputs: LiveTripDelayInput[];
  }> {
    let allRecords = Array.from(this.store.values());

    // Calculate global active summaries
    const totalOngoing = allRecords.filter((r) => r.status === 'ONGOING').length;
    const totalAssigned = allRecords.filter((r) => r.status === 'ASSIGNED').length;
    const totalWithConcerns = allRecords.filter(
      (r) => (r.status === 'ONGOING' || r.status === 'ASSIGNED') && r.concernPending === true
    ).length;

    const delayInputs: LiveTripDelayInput[] = allRecords
      .filter((r) => r.status === 'ONGOING' || r.status === 'ASSIGNED')
      .map((r) => ({
        status: r.status,
        startedAt: r.startedAt,
        scheduledAt: r.scheduledAt,
        etaMinutes: r.etaMinutes,
      }));

    // Status filtering
    if (query.status === 'CLOSED') {
      allRecords = allRecords.filter((r) => r.status === 'CLOSED');
    } else if (query.status === 'CANCELLED') {
      allRecords = allRecords.filter((r) => r.status === 'CANCELLED');
    } else if (query.status === 'UNASSIGNED') {
      allRecords = [];
    } else if (query.status === 'ASSIGNED') {
      allRecords = allRecords.filter((r) =>
        query.includeCompleted ? r.status === 'ASSIGNED' || r.status === 'CLOSED' : r.status === 'ASSIGNED'
      );
    } else if (query.status === 'ALL_ACTIVE') {
      allRecords = allRecords.filter((r) =>
        query.includeCompleted
          ? r.status === 'ONGOING' || r.status === 'ASSIGNED' || r.status === 'CLOSED'
          : r.status === 'ONGOING' || r.status === 'ASSIGNED'
      );
    } else {
      // Default to ONGOING
      allRecords = allRecords.filter((r) =>
        query.includeCompleted ? r.status === 'ONGOING' || r.status === 'CLOSED' : r.status === 'ONGOING'
      );
    }

    // Company filter
    if (query.companyId) {
      allRecords = allRecords.filter((r) => r.order?.companyId === query.companyId);
    }

    // Driver filter
    if (query.driverId) {
      allRecords = allRecords.filter((r) => r.driverId === query.driverId);
    }

    // Concern pending filter
    if (typeof query.hasConcern === 'boolean') {
      allRecords = allRecords.filter((r) => r.concernPending === query.hasConcern);
    }

    // Search filter
    if (query.search && query.search.trim().length > 0) {
      const term = query.search.toLowerCase().trim();
      allRecords = allRecords.filter((r) => {
        return (
          r.code.toLowerCase().includes(term) ||
          r.pickupAddress.toLowerCase().includes(term) ||
          r.dropAddress.toLowerCase().includes(term) ||
          r.company.toLowerCase().includes(term) ||
          r.driver?.fullName?.toLowerCase().includes(term) ||
          r.driver?.driverCode?.toLowerCase().includes(term) ||
          r.order?.vehicle?.registrationNumber?.toLowerCase().includes(term) ||
          r.order?.code?.toLowerCase().includes(term)
        );
      });
    }

    // Sorting
    const sortBy = query.sortBy ?? 'scheduledAt';
    const sortOrder = query.sortOrder ?? 'desc';
    allRecords.sort((a, b) => {
      let valA: any = a[sortBy as keyof LiveTripRecord];
      let valB: any = b[sortBy as keyof LiveTripRecord];

      if (valA instanceof Date) valA = valA.getTime();
      if (valB instanceof Date) valB = valB.getTime();

      if (valA === undefined || valA === null) valA = 0;
      if (valB === undefined || valB === null) valB = 0;

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    const total = allRecords.length;
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;
    const paginatedRecords = allRecords.slice(skip, skip + limit);

    return {
      records: paginatedRecords,
      total,
      summary: {
        totalOngoing,
        totalAssigned,
        totalWithConcerns,
      },
      delayInputs,
    };
  }

  /**
   * Finds a single live trip by ID
   */
  public async findLiveTripById(tripId: string): Promise<LiveTripRecord | null> {
    const record = this.store.get(tripId);
    return record ?? null;
  }
}
