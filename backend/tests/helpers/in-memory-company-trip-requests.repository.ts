import { randomUUID } from 'node:crypto';
import {
  ICompanyTripRequestsRepository,
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
  CompanyTripRequestProps,
} from '../../src/modules/company-trip-requests/index.js';
import { formatLocalDate } from '../../src/shared/utils/schedule-date.util.js';

// in-memory repository for tests
export class InMemoryCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  public store = new Map<string, CompanyTripRequestProps>();

  // map props to domain entity
  private toDomain(props: CompanyTripRequestProps): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({ ...props });
  }

  // create order in memory
  public async create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity> {
    const id = randomUUID();
    const now = new Date();

    const record: CompanyTripRequestProps = {
      id,
      code: data.code,
      status: data.status,
      source: data.source,
      companyId: data.companyId,
      companyName: null,
      tripType: data.tripType,
      pickupAddress: data.pickupAddress ?? null,
      pickupLatitude: data.pickupLatitude ?? null,
      pickupLongitude: data.pickupLongitude ?? null,
      dropAddress: data.dropAddress ?? null,
      dropLatitude: data.dropLatitude ?? null,
      dropLongitude: data.dropLongitude ?? null,
      scheduledAt: data.scheduledAt ?? null,
      vehicleId: data.vehicleId ?? null,
      vehicleMakeAndModel: null,
      vehicleRegistrationNumber: null,
      vehicleNeeded: data.vehicleNeeded ?? null,
      transmission: null,
      fuelType: null,
      automatic: data.automatic ?? false,
      isElectric: data.isElectric ?? false,
      contactName: data.contactName ?? null,
      contactPhone: data.contactPhone ?? null,
      notes: data.notes ?? null,
      distanceKm: null,
      etaMinutes: null,
      assignment: null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.set(id, record);
    return this.toDomain(record);
  }

  // find order by id
  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = this.store.get(id);
    if (!record) {
      return null;
    }
    return this.toDomain(record);
  }

  public async findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]> {
    return Array.from(this.store.values())
      .filter((request) =>
        request.companyId === companyId &&
        request.assignment !== null &&
        ['ASSIGNED', 'ONGOING'].includes(request.assignment.status)
      )
      .sort((a, b) => {
        const timeA = a.scheduledAt ? a.scheduledAt.getTime() : 0;
        const timeB = b.scheduledAt ? b.scheduledAt.getTime() : 0;
        return timeB - timeA;
      })
      .map((request) => this.toDomain(request));
  }

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number; statusCounts: CompanyTripRequestStatusCounts }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;

    const isDraftQuery = options.status === OrderStatus.DRAFT;

    let baseItems = Array.from(this.store.values()).filter((r) => {
      if (r.companyId !== companyId) return false;
      return isDraftQuery ? r.status === OrderStatus.DRAFT : r.status !== OrderStatus.DRAFT;
    });

    if (options.vehicleId) {
      baseItems = baseItems.filter((r) => r.vehicleId === options.vehicleId);
    }
    if (options.date) {
      baseItems = baseItems.filter((r) => r.scheduledAt && formatLocalDate(r.scheduledAt) === options.date);
    }

    const total = baseItems.length;

    const statusCounts: CompanyTripRequestStatusCounts = {
      [OrderStatus.RECEIVED]: 0,
      [OrderStatus.ACCEPTED]: 0,
      [OrderStatus.DRIVER_ASSIGNED]: 0,
      [OrderStatus.ONGOING]: 0,
      [OrderStatus.REJECTED]: 0,
      [OrderStatus.CANCELLED]: 0,
      COMPLETED: 0,
    };
    for (const item of baseItems) {
      if (item.status in statusCounts) {
        statusCounts[item.status as keyof CompanyTripRequestStatusCounts] += 1;
      }
      if ((item.status as string) === 'COMPLETED') {
        statusCounts.COMPLETED = (statusCounts.COMPLETED ?? 0) + 1;
      }
    }

    let items = [...baseItems];
    if (options.status && !isDraftQuery) {
      items = items.filter((r) => r.status === options.status);
    }

    items.sort((a, b) => {
      const timeA = a.scheduledAt ? a.scheduledAt.getTime() : 0;
      const timeB = b.scheduledAt ? b.scheduledAt.getTime() : 0;
      return timeB - timeA;
    });

    const startIndex = (page - 1) * limit;
    const paginated = items.slice(startIndex, startIndex + limit);

    return {
      items: paginated.map((r) => this.toDomain(r)),
      total,
      statusCounts,
    };
  }

  public async findActiveByVehicleAndSchedule(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeId?: string
  ): Promise<CompanyTripRequestEntity | null> {
    const match = Array.from(this.store.values()).find((request) =>
      request.companyId === companyId &&
      request.vehicleId === vehicleId &&
      request.scheduledAt?.getTime() === scheduledAt.getTime() &&
      [OrderStatus.RECEIVED, OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED, OrderStatus.ONGOING].includes(request.status) &&
      request.id !== excludeId
    );

    return match ? this.toDomain(match) : null;
  }

  // update order in memory
  public async update(
    id: string,
    data: Partial<CreateOrderRepoInput>
  ): Promise<CompanyTripRequestEntity> {
    const existing = this.store.get(id);
    if (!existing) {
      throw new Error(`Order ${id} not found`);
    }

    const updated: CompanyTripRequestProps = {
      ...existing,
      ...(data.status !== undefined && { status: data.status }),
      ...(data.tripType !== undefined && { tripType: data.tripType }),
      ...(data.pickupAddress !== undefined && { pickupAddress: data.pickupAddress }),
      ...(data.pickupLatitude !== undefined && { pickupLatitude: data.pickupLatitude }),
      ...(data.pickupLongitude !== undefined && { pickupLongitude: data.pickupLongitude }),
      ...(data.dropAddress !== undefined && { dropAddress: data.dropAddress }),
      ...(data.dropLatitude !== undefined && { dropLatitude: data.dropLatitude }),
      ...(data.dropLongitude !== undefined && { dropLongitude: data.dropLongitude }),
      ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
      ...(data.vehicleId !== undefined && { vehicleId: data.vehicleId }),
      ...(data.vehicleNeeded !== undefined && { vehicleNeeded: data.vehicleNeeded }),
      ...(data.automatic !== undefined && { automatic: data.automatic }),
      ...(data.isElectric !== undefined && { isElectric: data.isElectric }),
      ...(data.contactName !== undefined && { contactName: data.contactName }),
      ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
      ...(data.notes !== undefined && { notes: data.notes }),
      updatedAt: new Date(),
    };

    this.store.set(id, updated);
    return this.toDomain(updated);
  }

  // delete order from memory
  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  // find latest code by prefix
  public async findLatestCodeByPrefix(prefix: string): Promise<string | null> {
    const matching = Array.from(this.store.values())
      .map((r) => r.code)
      .filter((code) => code.startsWith(prefix))
      .sort()
      .reverse();
    return matching[0] ?? null;
  }
}
