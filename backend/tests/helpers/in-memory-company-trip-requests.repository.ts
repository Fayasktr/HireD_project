import { randomUUID } from 'node:crypto';
import {
  ICompanyTripRequestsRepository,
  CompanyTripRequestEntity,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
  CompanyTripRequestProps,
} from '../../src/modules/company-trip-requests/index.js';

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
      tripType: data.tripType,
      pickupAddress: data.pickupAddress ?? `${data.pickupLatitude}, ${data.pickupLongitude}`,
      pickupLatitude: data.pickupLatitude,
      pickupLongitude: data.pickupLongitude,
      dropAddress: data.dropAddress ?? `${data.dropLatitude}, ${data.dropLongitude}`,
      dropLatitude: data.dropLatitude,
      dropLongitude: data.dropLongitude,
      scheduledAt: data.scheduledAt,
      vehicleNeeded: data.vehicleNeeded,
      automatic: data.automatic,
      isElectric: data.isElectric,
      fuelType: data.fuelType ?? null,
      contactName: data.contactName ?? null,
      contactPhone: data.contactPhone ?? null,
      notes: data.notes ?? null,
      distanceKm: null,
      etaMinutes: null,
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

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;

    let items = Array.from(this.store.values()).filter((r) => r.companyId === companyId);

    if (options.status) {
      items = items.filter((r) => r.status === options.status);
    }

    items.sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());

    const total = items.length;
    const startIndex = (page - 1) * limit;
    const paginated = items.slice(startIndex, startIndex + limit);

    return {
      items: paginated.map((r) => this.toDomain(r)),
      total,
    };
  }
}
