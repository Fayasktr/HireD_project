import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { DriverOnboardingController } from '../src/modules/driver-onboarding/controllers/driver-onboarding.controller.js';
import { IDriverOnboardingService } from '../src/modules/driver-onboarding/services/driver-onboarding.service.js';

function makeResponse(): Response {
  const response = {
    locals: { driverId: 'driver-1' },
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  return response as unknown as Response;
}

describe('Driver onboarding status controller', () => {
  it('saves vehicle capabilities during onboarding', async () => {
    const service = { updateVehicle: vi.fn() } as unknown as IDriverOnboardingService;
    const response = makeResponse();
    const controller = new DriverOnboardingController(service);
    const body = {
      vehicleTypes: ['CAR'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    };

    await controller.updateVehicle({ body } as Request, response);

    expect(service.updateVehicle).toHaveBeenCalledWith('driver-1', body);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      message: 'Vehicle details saved',
    }));
  });

  it.each([
    ['PENDING_ONBOARDING', 'PENDING', 'Complete your onboarding details and upload all required documents.'],
    ['PENDING_REVIEW', 'PENDING', 'Your documents are pending review.'],
    ['REJECTED', 'REJECTED', 'Oops, some documents were rejected.'],
    ['ACTIVE', 'APPROVED', 'Your onboarding has been approved.'],
  ] as const)('returns %s as top-level %s status', async (driverStatus, responseStatus, message) => {
    const onboardingStatus = { driverId: 'driver-1', name: 'Driver Name', status: driverStatus };
    const service = { getStatus: vi.fn().mockResolvedValue(onboardingStatus) } as unknown as IDriverOnboardingService;
    const response = makeResponse();
    const controller = new DriverOnboardingController(service);

    await controller.getStatus({} as Request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      message,
      status: responseStatus,
      statusCode: 200,
      data: onboardingStatus,
    }));
  });
});
