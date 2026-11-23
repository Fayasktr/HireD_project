import { RequestHandler, Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { RegionController } from './controllers/region.controller.js';
import { PrismaRegionRepository } from './repositories/region.repository.js';
import { createPublicRegionsRouter, createRegionsRouter } from './routes/region.routes.js';
import { RegionService } from './services/region.service.js';
import { IPublicRegionService, IRegionRepository, IRegionService } from './types/region.types.js';

export * from './types/region.types.js';

export interface RegionsModule {
  repository: IRegionRepository;
  service: IRegionService & IPublicRegionService;
  controller: RegionController;
  router: Router;
  publicRouter: Router;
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
    publicRouter: createPublicRegionsRouter(controller),
  };
}
