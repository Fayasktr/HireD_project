import { PrismaClient } from '@prisma/client';
import { env } from '@config/env.config';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { INotificationPublisher, notificationService as defaultNotificationService } from '@modules/notifications/index';
import { LeaveRequestController } from './controllers/leave-request.controller';
import { PrismaLeaveRequestRepository } from './repositories/leave-request.repository';
import { createStaffLeaveRequestsRouter } from './routes/leave-request.routes';
import { LeaveRequestService } from './services/leave-request.service';
import { ILeaveRequestService } from './types/leave-request.types';

export { LeaveRequestService } from './services/leave-request.service';
export { PrismaLeaveRequestRepository } from './repositories/leave-request.repository';
export type {
  DriverCalendarData,
  ILeaveRequestRepository,
  ILeaveRequestService,
  LeaveRequestRecord,
  MarkAvailableDto,
  SubmitLeaveRequestDto,
} from './types/leave-request.types';

export interface LeaveRequestsModule {
  repository: PrismaLeaveRequestRepository;
  service: ILeaveRequestService;
  controller: LeaveRequestController;
  staffRouter: ReturnType<typeof createStaffLeaveRequestsRouter>;
}

export function createLeaveRequestsModule(
  db: PrismaClient = defaultPrisma,
  notifications: INotificationPublisher = defaultNotificationService,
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
