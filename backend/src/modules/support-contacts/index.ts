import type { PrismaClient } from '@prisma/client';
import { env } from '../../config/env.config';
import { prismaService } from '../../shared/database/prisma';
import { SupportContactController } from './controllers/support-contact.controller';
import { JsonSupportContactRepository } from './repositories/json-support-contact.repository';
import { PrismaRegionSupportContactRepository } from './repositories/prisma-region-support-contact.repository';
import {
  createAdminSupportContactRouter,
  createDriverSupportContactRouter,
  createPublicSupportContactRouter,
} from './routes/support-contact.routes';
import { SupportContactService } from './services/support-contact.service';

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
