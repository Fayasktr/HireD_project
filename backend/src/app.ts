import { createFinancialLedgerModule } from './modules/financial-ledger/index.js';
import { createCompanyStatementsRouter } from './modules/company-statements/index.js';
// ==============================================================================
// Express Application Scaffolding
// Configures middlewares, health check, auth routes, and error handlers
// ==============================================================================

import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.config.js';
import { prismaService } from './shared/database/prisma.js';
import { createAdminProfileRouter } from './modules/admin-profile/index.js';
import { requestLoggerMiddleware } from './shared/middleware/request.logger.middleware.js';
import { errorHandlerMiddleware } from './shared/middleware/error.handler.middleware.js';
import { createAuthModule, AuthModule } from './modules/auth/index.js';
import { createDriverAuthModule } from './modules/driver-auth/index.js';
import { createDriverOnboardingModule } from './modules/driver-onboarding/index.js';
import { createAdminCompanyManagementModule, AdminCompanyManagementModule } from './modules/admin-company-management/index.js';
import { createCompanyAuthModule, CompanyAuthModule } from './modules/company-auth/index.js';
import { createDriverAvailabilityModule } from './modules/driver-availability/index.js';
import { createDriverOnlineStatusModule } from './modules/driver-online-status/index.js';
import { createDriverTripsModule } from './modules/driver-trips/index.js';
import { createDriverWalletModule } from './modules/driver-wallet/index.js';
import { createDriverDetailsModule } from './modules/driver-details/index.js';
import { createSupportContactsModule } from './modules/support-contacts/index.js';
import { createCompanyTripRequestsModule, CompanyTripRequestsModule } from './modules/company-trip-requests/index.js';
import { createCompanyVehiclesModule, CompanyVehiclesModule } from './modules/company-vehicles/index.js';
import { createCompanyDashboardModule, CompanyDashboardModule } from './modules/company-dashboard/index.js';
import { createAdminTelemetryModule, AdminTelemetryModule } from './modules/admin-telemetry/index.js';
import { createAdminStatementsModule, AdminStatementsModule } from './modules/admin-statements/index.js';
import { createAdminReportsModule, AdminReportsModule } from './modules/admin-reports/index.js';
import { createAdminOrdersModule, AdminOrdersModule } from './modules/admin-orders/index.js';
import { createAdminDriversModule, AdminDriversModule } from './modules/admin-drivers/index.js';
import { createAdminExpensesModule, AdminExpensesModule } from './modules/admin-expenses/index.js';
import { createAdminRecoveryModule, AdminRecoveryModule } from './modules/admin-recovery/index.js';
import { createSuperAdminManagementModule, SuperAdminManagementModule } from './modules/super-admin-management/index.js';
import { createRegionsModule, RegionsModule } from './modules/regions/index.js';
import { createNotificationModule, NotificationModule } from './modules/notifications/index.js';

export interface AppCustomModules {
  customAuthModule?: AuthModule;
  customAdminCompanyModule?: AdminCompanyManagementModule;
  customCompanyAuthModule?: CompanyAuthModule;
  customCompanyTripRequestsModule?: CompanyTripRequestsModule;
  customCompanyVehiclesModule?: CompanyVehiclesModule;
  customCompanyDashboardModule?: CompanyDashboardModule;
  customAdminTelemetryModule?: AdminTelemetryModule;
  customAdminStatementsModule?: AdminStatementsModule;
  customAdminReportsModule?: AdminReportsModule;
  customAdminOrdersModule?: AdminOrdersModule;
  customAdminDriversModule?: AdminDriversModule;
  customAdminExpensesModule?: AdminExpensesModule;
  customAdminRecoveryModule?: AdminRecoveryModule;
  customSuperAdminManagementModule?: SuperAdminManagementModule;
  customRegionsModule?: RegionsModule;
  customNotificationModule?: NotificationModule;
}

export function createApp(customAuthModuleOrOptions?: AuthModule | AppCustomModules): express.Application {
  const customModules: AppCustomModules =
    customAuthModuleOrOptions && 'router' in customAuthModuleOrOptions
      ? { customAuthModule: customAuthModuleOrOptions }
      : (customAuthModuleOrOptions as AppCustomModules) || {};

  const app = express();

  // Basic Security & Parsing Middlewares
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        // In development or when CORS_ORIGIN is '*', dynamically allow the requesting origin
        // so credentials (HttpOnly cookies) are permitted by modern browser security policies
        if (!requestOrigin || env.CORS_ORIGIN === '*' || env.NODE_ENV !== 'production') {
          callback(null, true);
        } else {
          const allowed = env.CORS_ORIGIN.split(',').map((o) => o.trim());
          if (allowed.includes(requestOrigin)) {
            callback(null, true);
          } else {
            callback(new Error(`Origin ${requestOrigin} not allowed by CORS`));
          }
        }
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Request Correlation & Logging
  app.use(requestLoggerMiddleware);
  const ledger = createFinancialLedgerModule();
  app.use('/api/v1/admin/transactions', ledger.adminRouter);
  app.use('/api/v1/company/transactions', ledger.companyRouter);
  app.use('/api/v1/driver/transactions', ledger.driverRouter);

  const notificationModule =
    customModules.customNotificationModule ?? createNotificationModule();
  app.use('/api/v1/driver/notifications', notificationModule.driverRouter);
  app.use('/api/v1/company/notifications', notificationModule.companyRouter);
  app.use('/api/v1/admin/notifications', notificationModule.adminRouter);
  const driverDetailsModule = createDriverDetailsModule();
  const supportContactsModule = createSupportContactsModule();
  const driverOnboardingModule = createDriverOnboardingModule(undefined, {
    profilePictureController: driverDetailsModule.controller,
  });
  app.use('/api/v1/driver-auth', createDriverAuthModule().router);
  app.use('/api/v1/driver-onboarding', driverOnboardingModule.router);
  app.use(
    '/api/v1/admin/companies',
    customModules.customAdminCompanyModule?.router ?? createAdminCompanyManagementModule().router
  );
  const adminOrdersModule =
    customModules.customAdminOrdersModule ?? createAdminOrdersModule();
  app.use('/api/v1/admin/orders', adminOrdersModule.router);
  app.use('/api/v1/admin/dashboard', adminOrdersModule.dashboardRouter);

  const adminDriversModule =
    customModules.customAdminDriversModule ?? createAdminDriversModule();
  app.use('/api/v1/admin/drivers', adminDriversModule.router);
  app.use('/api/v1/admin/driver-onboarding', adminDriversModule.onboardingRouter);

  app.use(
    '/api/v1/company/auth',
    customModules.customCompanyAuthModule?.router ?? createCompanyAuthModule().router
  );

  const companyTripRequestsRouter =
    customModules.customCompanyTripRequestsModule?.router ?? createCompanyTripRequestsModule().router;
  app.use('/api/v1/company/trip-requests', companyTripRequestsRouter);
  app.use('/api/v1/company/orders', companyTripRequestsRouter);
  app.use('/api/v1/company/statements', createCompanyStatementsRouter());
  app.use(
    '/api/v1/company/vehicles',
    customModules.customCompanyVehiclesModule?.router ?? createCompanyVehiclesModule().router
  );
  app.use(
    '/api/v1/company/badge-counts',
    customModules.customCompanyDashboardModule?.router ?? createCompanyDashboardModule().router
  );
  app.use(
    '/api/v1/company/dashboard/overview',
    customModules.customCompanyDashboardModule?.overviewRouter ?? createCompanyDashboardModule().overviewRouter
  );
  app.use(
    '/api/v1/company/dashboard/analytics',
    customModules.customCompanyDashboardModule?.analyticsRouter ?? createCompanyDashboardModule().analyticsRouter
  );

  app.use('/api/v1/driver', createDriverAvailabilityModule().router);
  app.use('/api/v1/driver', createDriverOnlineStatusModule().router);
  app.use('/api/v1', supportContactsModule.publicRouter);
  const driverTripsModule = createDriverTripsModule();
  app.use('/api/v1/driver/trips', driverTripsModule.router);
  app.use('/api/v1/drivers/me/trips', driverTripsModule.historyRouter);
  app.use('/api/v1/driver', driverTripsModule.driverRouter);
  app.use('/api/v1/driver/wallet', createDriverWalletModule().router);
  app.use('/api/v1/driver', driverDetailsModule.router);

  // Administrative Telemetry and Operations (Mount telemetry first so /live takes precedence over :id)
  app.use(
    '/api/v1/admin/trips',
    customModules.customAdminTelemetryModule?.router ?? createAdminTelemetryModule().router
  );
  app.use('/api/v1/admin/trips', adminOrdersModule.tripsRouter);
  app.use(
    '/api/v1/admin/trips',
    customModules.customAdminRecoveryModule?.router ?? createAdminRecoveryModule().router
  );

  app.use(
    '/api/v1/admin/statements',
    customModules.customAdminStatementsModule?.router ?? createAdminStatementsModule().router
  );
  app.use(
    '/api/v1/admin/reports',
    customModules.customAdminReportsModule?.router ?? createAdminReportsModule().router
  );
  app.use(
    '/api/v1/admin/expenses',
    customModules.customAdminExpensesModule?.router ?? createAdminExpensesModule().router
  );
  app.use(
    '/api/v1/admin/admins',
    customModules.customSuperAdminManagementModule?.router ?? createSuperAdminManagementModule().router
  );
  const regionsModule = customModules.customRegionsModule ?? createRegionsModule();
  app.use('/api/v1/regions', regionsModule.publicRouter);
  app.use('/api/v1/admin/regions', regionsModule.router);
  app.use('/api/v1/admin/support-contact', supportContactsModule.adminRouter);

  // Scaffolding Health Check Endpoint (Verifies Database Liveness)
  app.get('/health', async (_req: Request, res: Response) => {
    const isDbAlive = await prismaService.healthCheck();
    const statusCode = isDbAlive ? 200 : 503;

    return res.status(statusCode).json({
      status: isDbAlive ? 'UP' : 'DOWN',
      timestamp: new Date().toISOString(),
      services: {
        database: isDbAlive ? 'CONNECTED' : 'DISCONNECTED',
      },
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // Mount Auth Module Routes (EPIC-01: US-001)
  const authModule = customModules.customAuthModule ?? createAuthModule();
  app.use('/api/v1/auth', authModule.router);
  app.use('/api/v1/admin/auth', authModule.adminRouter);
  app.use('/api/v1/admin/profile', createAdminProfileRouter(prismaService.client));

  // Fallback 404 Handler for Unmounted Routes
  app.use((req: Request, res: Response) => {
    return res.status(404).json({
      success: false,
      error: 'NotFound',
      message: `Cannot ${req.method} ${req.path}. Route not found.`,
      timestamp: new Date().toISOString(),
    });
  });

  // Centralized Error Handling Middleware
  app.use(errorHandlerMiddleware);

  return app;
}
