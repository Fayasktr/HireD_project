import type {
  DriverSupportContactsResult,
  RegionalSupportGroup,
  SupportContact,
} from '../types/support-contact.types.js';
import type { SupportContactRepository } from '../repositories/json-support-contact.repository.js';
import type { RegionSupportContactRepository } from '../repositories/prisma-region-support-contact.repository.js';
import type { SupportContactInput } from '../validations/support-contact.validation.js';

export class SupportContactService {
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
}
