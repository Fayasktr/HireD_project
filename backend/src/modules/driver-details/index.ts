import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import type { DriverDocumentStorage } from '../../shared/storage/private-object-storage.js';
import { S3DriverDocumentStorage } from '../../infrastructure/storage/s3-private-object-storage.js';
import { PrismaRegionRepository } from '../regions/repositories/region.repository.js';
import { DriverDetailsController } from './controllers/driver-details.controller.js';
import { PrismaDriverAccountSecurityRepository } from './repositories/driver-account-security.repository.js';
import { PrismaDriverDetailsRepository } from './repositories/driver-details.repository.js';
import { PrismaDriverVehicleCapabilitiesRepository } from './repositories/driver-vehicle-capabilities.repository.js';
import { createDriverDetailsRouter } from './routes/driver-details.routes.js';
import { DriverAccountSecurityService } from './services/driver-account-security.service.js';
import { DriverDetailsService } from './services/driver-details.service.js';
import { DriverVehicleCapabilitiesService } from './services/driver-vehicle-capabilities.service.js';
import { DriverProfileImageStorage, S3DriverProfileImageStorage } from './services/s3-profile-image-storage.service.js';

export type DriverDetailsModuleDeps = {
  documentStorage?: DriverDocumentStorage;
  profileImageStorage?: DriverProfileImageStorage;
};

export function createDriverDetailsModule(
  db: PrismaClient = defaultPrisma,
  deps: DriverDetailsModuleDeps = {},
) {
  const repository = new PrismaDriverDetailsRepository(db);
  const documentStorage = deps.documentStorage ?? new S3DriverDocumentStorage();
  const profileImageStorage = deps.profileImageStorage ?? new S3DriverProfileImageStorage();
  const regions = new PrismaRegionRepository(db);
  const service = new DriverDetailsService(repository, documentStorage, profileImageStorage, regions);
  const vehicleCapabilities = new DriverVehicleCapabilitiesService(
    new PrismaDriverVehicleCapabilitiesRepository(db),
  );
  const accountSecurity = new DriverAccountSecurityService(
    new PrismaDriverAccountSecurityRepository(db),
  );
  const controller = new DriverDetailsController(service, vehicleCapabilities, accountSecurity);
  return {
    repository,
    service,
    vehicleCapabilities,
    accountSecurity,
    controller,
    router: createDriverDetailsRouter(controller),
  };
}
