import { env } from '../../config/env.config.js';
import { SupportContactController } from './controllers/support-contact.controller.js';
import { JsonSupportContactRepository } from './repositories/json-support-contact.repository.js';
import { createAdminSupportContactRouter, createPublicSupportContactRouter } from './routes/support-contact.routes.js';
import { SupportContactService } from './services/support-contact.service.js';

export function createSupportContactsModule() {
  const repository = new JsonSupportContactRepository(env.SUPPORT_CONTACT_FILE);
  const service = new SupportContactService(repository);
  const controller = new SupportContactController(service);

  return {
    repository,
    service,
    controller,
    publicRouter: createPublicSupportContactRouter(controller),
    adminRouter: createAdminSupportContactRouter(controller),
  };
}

export type SupportContactsModule = ReturnType<typeof createSupportContactsModule>;
