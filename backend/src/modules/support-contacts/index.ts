import type { PrismaClient } from '@prisma/client';
import { env } from '../../config/env.config.js';
import { prismaService } from '../../shared/database/prisma.js';
import { SupportContactController } from './controllers/support-contact.controller.js';
import { JsonSupportContactRepository } from './repositories/json-support-contact.repository.js';
import { PrismaRegionSupportContactRepository } from './repositories/prisma-region-support-contact.repository.js';
import {
  createAdminSupportContactRouter,
  createDriverSupportContactRouter,
  createPublicSupportContactRouter,
} from './routes/support-contact.routes.js';
import { SupportContactService } from './services/support-contact.service.js';

export function createSupportContactsModule(prisma: PrismaClient = prismaService.client) {
  const repository = new JsonSupportContactRepository(env.SUPPORT_CONTACT_FILE);
  const regionRepository = new PrismaRegionSupportContactRepository(prisma);
  const service = new SupportContactService(repository, regionRepository);
  const controller = new SupportContactController(service);

  return {
    repository,
    regionRepository,
    service,
    tripContactResolver: service,
    controller,
    publicRouter: createPublicSupportContactRouter(controller),
    driverRouter: createDriverSupportContactRouter(controller),
    adminRouter: createAdminSupportContactRouter(controller),
  };
}

export type SupportContactsModule = ReturnType<typeof createSupportContactsModule>;
