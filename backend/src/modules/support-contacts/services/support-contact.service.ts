import type {
  ITripSupportContactResolver,
  TripSupportContact,
} from '@/shared/ports/trip-support-contact.port.js';
import type {
  DriverSupportContactsResult,
  RegionalSupportGroup,
  RegionAdminContact,
  SupportContact,
  SupportRegionSummary,
} from '../types/support-contact.types.js';
import type { SupportContactRepository } from '../repositories/json-support-contact.repository.js';
import type { RegionSupportContactRepository } from '../repositories/prisma-region-support-contact.repository.js';
import type { SupportContactInput } from '../validations/support-contact.validation.js';

const TRIP_SUPPORT_ROLE_PRIORITY: Record<string, number> = {
  ADMIN: 0,
  LEAD_HEAD: 1,
  OPERATIONS_EXECUTIVE: 2,
};

function toTripSupportContact(
  contact: RegionAdminContact,
  region: SupportRegionSummary | null,
  source: 'TRIP_REGION' | 'FALLBACK',
): TripSupportContact {
  return {
    adminId: contact.adminId,
    name: contact.name,
    role: contact.role,
    phone: contact.phone,
    whatsapp: contact.whatsapp,
    email: contact.email,
    emergencyNumber: contact.emergencyNumber,
    region,
    source,
  };
}

export class SupportContactService implements ITripSupportContactResolver {
  constructor(
    private readonly repository: SupportContactRepository,
    private readonly regionRepository?: RegionSupportContactRepository,
  ) {}

  get(): Promise<SupportContact> {
    return this.repository.get();
  }

  async update(contact: SupportContactInput): Promise<SupportContact> {
    await this.repository.save(contact);
    return contact;
  }

  async getForDriver(driverId: string, requestedRegionId?: string): Promise<DriverSupportContactsResult> {
    if (!this.regionRepository) {
      throw new Error('Region support contact repository is not configured');
    }

    const driverRegionIds = await this.regionRepository.findDriverRegionIds(driverId);
    const targetRegionIds = requestedRegionId ? [requestedRegionId] : driverRegionIds;

    const rows = await this.regionRepository.findAdminsByRegionIds(targetRegionIds);
    const groupMap = new Map<string, RegionalSupportGroup>();

    for (const row of rows) {
      let group = groupMap.get(row.region.id);
      if (!group) {
        group = { region: row.region, contacts: [] };
        groupMap.set(row.region.id, group);
      }
      if (!group.contacts.some((c) => c.adminId === row.contact.adminId)) {
        group.contacts.push(row.contact);
      }
    }

    const regions = [...groupMap.values()];
    const fallback = regions.length === 0 ? await this.regionRepository.findDefaultAdminContact() : null;

    return { regions, fallback };
  }

  async resolveForRegion(regionId: string | null): Promise<TripSupportContact | null> {
    if (!this.regionRepository) {
      throw new Error('Region support contact repository is not configured');
    }

    if (regionId) {
      const resolved = await this.resolveByRegionIds([regionId]);
      const match = resolved.get(regionId);
      if (match) return match;
    }

    const fallback = await this.regionRepository.findDefaultAdminContact();
    return fallback ? toTripSupportContact(fallback, null, 'FALLBACK') : null;
  }

  async resolveForRegions(regionIds: Array<string | null>): Promise<Map<string, TripSupportContact>> {
    if (!this.regionRepository) {
      throw new Error('Region support contact repository is not configured');
    }

    const uniqueIds = [...new Set(regionIds.filter((id): id is string => Boolean(id)))];
    const resolved = await this.resolveByRegionIds(uniqueIds);

    const needsFallback = regionIds.some((id) => !id || !resolved.has(id));
    if (needsFallback) {
      const fallback = await this.regionRepository.findDefaultAdminContact();
      if (fallback) {
        resolved.set('__fallback__', toTripSupportContact(fallback, null, 'FALLBACK'));
      }
    }

    return resolved;
  }

  private async resolveByRegionIds(regionIds: string[]): Promise<Map<string, TripSupportContact>> {
    const resolved = new Map<string, TripSupportContact>();
    if (!this.regionRepository || regionIds.length === 0) return resolved;

    const rows = await this.regionRepository.findTripSupportAdminsByRegionIds(regionIds);
    const bestByRegion = new Map<string, { priority: number; contact: TripSupportContact }>();

    for (const row of rows) {
      const priority = TRIP_SUPPORT_ROLE_PRIORITY[row.contact.role];
      if (priority === undefined) continue;

      const current = bestByRegion.get(row.region.id);
      if (!current || priority < current.priority) {
        bestByRegion.set(row.region.id, {
          priority,
          contact: toTripSupportContact(row.contact, row.region, 'TRIP_REGION'),
        });
      }
    }

    for (const [regionId, entry] of bestByRegion.entries()) {
      resolved.set(regionId, entry.contact);
    }
    return resolved;
  }
}
