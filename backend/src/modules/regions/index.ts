import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { RegionController } from './controllers/region.controller.js';
import { PrismaRegionRepository } from './repositories/region.repository.js';
import { createRegionsRouter } from './routes/region.routes.js';
import { RegionService } from './services/region.service.js';
import { IRegionRepository, IRegionService } from './types/region.types.js';

export * from './types/region.types.js';

export interface RegionsModule {
  repository: IRegionRepository;
  service: IRegionService;
  controller: RegionController;
  router: Router;
}

export function createRegionsModule(
  db: PrismaClient | IRegionRepository = defaultPrisma,
  auth?: RequestHandler
): RegionsModule {
  const repository = 'findAndCount' in db ? db : new PrismaRegionRepository(db);
  const service = new RegionService(repository);
  const controller = new RegionController(service);
  return {
    repository,
    service,
    controller,
    router: createRegionsRouter(controller, auth),
  };
}
