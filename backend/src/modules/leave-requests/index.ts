import { PrismaClient } from '@prisma/client';
import { env } from '@/config/env.config.js';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import { INotificationService, notificationService as defaultNotificationService } from '@/modules/notifications/index.js';
import { LeaveRequestController } from './controllers/leave-request.controller.js';
import { PrismaLeaveRequestRepository } from './repositories/leave-request.repository.js';
import { createStaffLeaveRequestsRouter } from './routes/leave-request.routes.js';
import { LeaveRequestService } from './services/leave-request.service.js';
import { ILeaveRequestService } from './types/leave-request.types.js';

export { LeaveRequestService } from './services/leave-request.service.js';
export { PrismaLeaveRequestRepository } from './repositories/leave-request.repository.js';
export type {
  DriverCalendarData,
  ILeaveRequestRepository,
  ILeaveRequestService,
  LeaveRequestRecord,
  MarkAvailableDto,
  SubmitLeaveRequestDto,
} from './types/leave-request.types.js';

export interface LeaveRequestsModule {
  repository: PrismaLeaveRequestRepository;
  service: ILeaveRequestService;
  controller: LeaveRequestController;
  staffRouter: ReturnType<typeof createStaffLeaveRequestsRouter>;
}

export function createLeaveRequestsModule(
  db: PrismaClient = defaultPrisma,
  notifications: INotificationService = defaultNotificationService,
): LeaveRequestsModule {
  const repository = new PrismaLeaveRequestRepository(db);
  const service = new LeaveRequestService(repository, notifications, {
    operatingHours: {
      startTime: env.OPERATING_HOURS_START,
      endTime: env.OPERATING_HOURS_END,
      timeZone: env.AVAILABILITY_TIMEZONE,
    },
    escalationSlaMinutes: env.LEAVE_ESCALATION_SLA_MINUTES,
    promptTime: env.AVAILABILITY_PROMPT_TIME,
  });
  const controller = new LeaveRequestController(service);
  const staffRouter = createStaffLeaveRequestsRouter(controller);

  return { repository, service, controller, staffRouter };
}
