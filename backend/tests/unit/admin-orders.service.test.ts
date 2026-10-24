/**
 * ==============================================================================
 * Unit Tests: Admin Orders Domain Service (ADM-012 / US-032)
 * File: tests/unit/admin-orders.service.test.ts
 *
 * Validates domain rules, company active checks, distance & ETA estimation,
 * order code format, status transitions, and OTP generation.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { OrderStatus, OrderSource } from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService Unit Tests (ADM-012)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const inactiveCompanyId = 'c1234567-89ab-cdef-0123-456789abcdef';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repo);

    repo.seedCompany({
      id: validCompanyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedCompany({
      id: inactiveCompanyId,
      companyName: 'Inactive Corp',
      contactPerson: 'Bob Inactive',
      contactEmail: 'bob@inactive.com',
      contactPhone: '+919123456789',
      isActive: false,
    });
  });

  const getValidDto = () => ({
    companyId: validCompanyId,
    source: OrderSource.PHONE_WHATSAPP,
    pickupAddress: 'Cochin Port Trust, Willingdon Island, Kochi',
    pickupLatitude: 9.961234,
    pickupLongitude: 76.265432,
    dropAddress: 'Industrial Estate, Kalamassery, Kochi',
    dropLatitude: 10.045678,
    dropLongitude: 76.321098,
    scheduledAt: new Date('2026-10-21T06:00:00.000Z'),
    vehicleNeeded: 'Eicher Pro 2049 (2.5T)',
    automatic: false,
    isElectric: false,
    contactName: 'Suresh Babu',
    contactPhone: '+919447123456',
    notes: 'Urgent cargo clearance',
    tripType: 'POINT_TO_POINT',
    amount: 3500.0,
  });

  it('throws NotFoundError when the corporate company does not exist', async () => {
    const dto = {
      ...getValidDto(),
      companyId: '00000000-0000-0000-0000-000000000000',
    };

    await expect(service.createOrder(dto)).rejects.toThrow(NotFoundError);
    await expect(service.createOrder(dto)).rejects.toThrow('Corporate company not found');
  });

  it('throws BadRequestError when the corporate company is inactive', async () => {
    const dto = {
      ...getValidDto(),
      companyId: inactiveCompanyId,
    };

    await expect(service.createOrder(dto)).rejects.toThrow(BadRequestError);
    await expect(service.createOrder(dto)).rejects.toThrow(
      'Corporate company account is inactive and cannot place orders'
    );
  });

  it('calculates distanceKm and etaMinutes using Haversine formula', async () => {
    const dto = getValidDto();
    const result = await service.createOrder(dto);

    expect(result.distanceKm).toBeDefined();
    expect(result.distanceKm).toBeGreaterThan(10);
    expect(result.etaMinutes).toBeDefined();
    expect(result.etaMinutes).toBeGreaterThan(15);
  });

  it('generates unique order code formatted as ORD-YYYYMMDD-XXXX', async () => {
    const dto = getValidDto();
    const result = await service.createOrder(dto);

    expect(result.code).toMatch(/^ORD-\d{8}-\d{4}$/);
  });

  it('retries code generation when initial code collision occurs', async () => {
    let callCount = 0;
    const originalExistsByCode = repo.existsByCode.bind(repo);
    vi.spyOn(repo, 'existsByCode').mockImplementation(async (code: string) => {
      callCount++;
      if (callCount === 1) {
        return true; // Simulate collision on 1st attempt
      }
      return originalExistsByCode(code);
    });

    const dto = getValidDto();
    const result = await service.createOrder(dto);

    expect(callCount).toBeGreaterThanOrEqual(2);
    expect(result.code).toMatch(/^ORD-\d{8}-\d{4}$/);
  });

  it('when amount is provided: sets ACCEPTED, generates 4-digit deliveryOtp, and sets fareConfirmedAt', async () => {
    const dto = {
      ...getValidDto(),
      amount: 4200.0,
    };

    const result = await service.createOrder(dto);

    expect(result.status).toBe(OrderStatus.ACCEPTED);
    expect(result.amount).toBe(4200.0);
    expect(result.deliveryOtp).toBeDefined();
    expect(result.deliveryOtp).toMatch(/^\d{4}$/);
    expect(result.fareConfirmedAt).toBeDefined();
    expect(new Date(result.fareConfirmedAt!).getTime()).not.toBeNaN();
  });

  it('when amount is omitted or null: sets RECEIVED, null deliveryOtp, and null fareConfirmedAt', async () => {
    const dto = {
      ...getValidDto(),
      amount: null,
    };

    const result = await service.createOrder(dto);

    expect(result.status).toBe(OrderStatus.RECEIVED);
    expect(result.amount).toBeNull();
    expect(result.deliveryOtp).toBeNull();
    expect(result.fareConfirmedAt).toBeNull();
  });

  it('correctly handles scheduledAt provided as ISO string', async () => {
    const dto = {
      ...getValidDto(),
      scheduledAt: '2026-10-25T14:30:00.000Z',
    };

    const result = await service.createOrder(dto);
    expect(result.scheduledAt).toBe('2026-10-25T14:30:00.000Z');
  });

  it('stores order in repository and returns serialized JSON matching AdminOrderResponseDto', async () => {
    const dto = getValidDto();
    const result = await service.createOrder(dto);

    const stored = repo.getAllOrders();
    expect(stored.length).toBe(1);
    expect(stored[0].id).toBe(result.id);
    expect(stored[0].code).toBe(result.code);
    expect(result).toHaveProperty('id');
    expect(result).toHaveProperty('createdAt');
    expect(result).toHaveProperty('updatedAt');
  });
});
