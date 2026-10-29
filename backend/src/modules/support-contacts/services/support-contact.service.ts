import type { SupportContact } from '../types/support-contact.types.js';
import type { SupportContactRepository } from '../repositories/json-support-contact.repository.js';
import type { SupportContactInput } from '../validations/support-contact.validation.js';

export class SupportContactService {
  constructor(private readonly repository: SupportContactRepository) {}

  get(): Promise<SupportContact> {
    return this.repository.get();
  }

  async update(contact: SupportContactInput): Promise<SupportContact> {
    await this.repository.save(contact);
    return contact;
  }
}
