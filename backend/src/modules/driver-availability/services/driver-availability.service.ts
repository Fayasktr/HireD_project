import {
  ILeaveRequestService,
  LeaveRequestRecord,
  MarkAvailableDto,
  SubmitLeaveRequestDto,
} from '@/modules/leave-requests/index.js';
import {
  DriverAvailabilityResponse,
  IDriverTripDatesRepository,
} from '../types/driver-availability.types.js';

export interface IDriverAvailabilityService {
  get(driverId: string): Promise<DriverAvailabilityResponse>;
  markAvailable(driverId: string, dto: MarkAvailableDto): Promise<LeaveRequestRecord>;
  submitLeave(driverId: string, dto: SubmitLeaveRequestDto): Promise<LeaveRequestRecord>;
}

export class DriverAvailabilityService implements IDriverAvailabilityService {
  constructor(
    private readonly tripDatesRepo: IDriverTripDatesRepository,
    private readonly leaveRequestService: ILeaveRequestService,
  ) {}

  async get(driverId: string): Promise<DriverAvailabilityResponse> {
    const [calendar, tripAssignedDates] = await Promise.all([
      this.leaveRequestService.getDriverCalendar(driverId),
      this.tripDatesRepo.findTripAssignedDates(driverId),
    ]);

    return {
      driverId: calendar.driverId,
      driverCode: calendar.driverCode,
      unavailableDates: [...calendar.unavailableDates].sort(),
      pendingLeaveDates: [...calendar.pendingLeaveDates].sort(),
      rejectedLeaveDates: [...calendar.rejectedLeaveDates].sort(),
      tomorrow: calendar.tomorrow,
      tripAssignedDates: [...tripAssignedDates].sort(),
    };
  }

  async markAvailable(driverId: string, dto: MarkAvailableDto): Promise<LeaveRequestRecord> {
    return this.leaveRequestService.markDriverAvailable(driverId, dto);
  }

  async submitLeave(driverId: string, dto: SubmitLeaveRequestDto): Promise<LeaveRequestRecord> {
    return this.leaveRequestService.submitLeaveRequest(driverId, dto);
  }
}
