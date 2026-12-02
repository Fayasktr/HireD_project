import { randomUUID } from 'node:crypto';
import { EventEmitter, once } from 'node:events';
import { PrismaClient } from '@prisma/client';
import express from 'express';
import request, { type Test } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { driverTokenService } from '@/modules/driver-auth/services/driver-token.service.js';
import { DriverTripsController } from '@/modules/driver-trips/controllers/driver-trips.controller.js';
import { PrismaDriverTripsRepository } from '@/modules/driver-trips/repositories/driver-trips.repository.js';
import { TripOtpEmailRepository } from '@/modules/driver-trips/repositories/trip-otp-email.repository.js';
import { createDriverTripsRouter } from '@/modules/driver-trips/routes/driver-trips.routes.js';
import { DriverTripsService } from '@/modules/driver-trips/services/driver-trips.service.js';
import type { DriverTrip } from '@/modules/driver-trips/types/driver-trips.types.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';
import type { PrivateObjectStorage } from '@/shared/storage/private-object-storage.js';

// Use a disposable migrated DB because the payout ledger is immutable.
const databaseUrl = process.env.TRIP_CLOSURE_TEST_DATABASE_URL;
const root = '/api/v1/driver/trips';
const uploadedImage = async () => ({ contentType: 'image/jpeg', sizeBytes: 1024 });

describe.skipIf(!databaseUrl)('resumable driver trip closure on PostgreSQL', () => {
  let db: PrismaClient;
  let driverId: string;
  let token: string;

  beforeAll(async () => {
    db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    const driver = await db.driver.create({
      data: {
        driverCode: randomUUID().slice(0, 20), driverType: 'COMMISSION',
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'fixture' } },
      },
    });
    driverId = driver.id;
    token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
  });

  afterAll(async () => { await db?.$disconnect(); });

  function api(now = () => new Date(), getObjectMetadata = uploadedImage, emailEnabled = true) {
    const repository = new PrismaDriverTripsRepository(db, undefined, emailEnabled);
    const service = new DriverTripsService(repository, { getObjectMetadata } as PrivateObjectStorage, now);
    const app = express();
    app.use(express.json());
    app.use(root, createDriverTripsRouter(new DriverTripsController(service)));
    app.use(errorHandlerMiddleware);
    return request(app);
  }

  function authorize(call: Test) {
    return call.set('Authorization', `Bearer ${token}`);
  }

  async function progress(tripId: string, now = () => new Date()) {
    const response = await authorize(api(now).get(root)).expect(200);
    return (response.body.data.trips as DriverTrip[]).find(trip => trip.id === tripId);
  }

  async function fixture(category: 'DELIVERY' | 'OTHER_WORKS', email?: string) {
    const order = email ? await db.order.create({ data: {
      code: randomUUID().slice(0, 20), status: 'ONGOING', deliveryOtp: '482193',
      contact: { create: { contactEmail: email } },
    } }) : null;
    const trip = await db.trip.create({
      data: {
        code: randomUUID().slice(0, 20), driverId, company: 'Fixture', status: 'ONGOING',
        category, otpRequired: category !== 'OTHER_WORKS', scheduledAt: new Date(), orderId: order?.id,
        execution: { create: { startOdometerReading: 100, dropOtp: '482193' } },
        commercial: { create: { tripAmount: 1000, driverSplitPercent: 30, companySplitPercent: 70 } },
      },
    });
    const key = () => `trip-evidence/${driverId}/${trip.id}/${randomUUID()}`;
    return {
      trip,
      path: `${root}/${trip.id}`,
      selfiePath: `trip-end-selfies/${driverId}/${trip.id}/${randomUUID()}`,
      evidence: {
        endOdometerReading: 120,
        endOdometerPhotoPath: key(),
        vehiclePhotos: { front: key(), back: key(), left: key(), right: key() },
        gpsDistanceKm: 20,
      },
    };
  }

  it('restores expenses, validated evidence and OTP status and posts one payout on concurrent close', async () => {
    const { trip, path, selfiePath, evidence } = await fixture('DELIVERY', 'receiver@example.test');
    const client = api();
    await client.post(`${path}/closure-otp`).expect(401);
    const foreignToken = await driverTokenService.issueAccessToken(randomUUID(), 'ACTIVE');
    await client.put(`${path}/closure-evidence`).set('Authorization', `Bearer ${foreignToken}`).send(evidence).expect(404);
    expect(await progress(trip.id)).toMatchObject({
      startLocation: null,
      closureProgress: { expenseCount: 0, nextStep: 'EXPENSES' },
    });
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(400);
    await authorize(client.post(`${path}/expenses`)).send({ type: 'fuel', amount: 50 }).expect(200);
    expect((await progress(trip.id))?.closureProgress).toMatchObject({ expenseCount: 1, nextStep: 'CLOSURE_EVIDENCE' });
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(400);
    await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath, deferOtpEmail: true }).expect(200);
    await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath }).expect(200);
    expect(await db.tripOtpEmail.count({ where: { tripId: trip.id } })).toBe(0);
    await authorize(client.post(`${path}/closure-otp`)).expect(409);
    await authorize(client.post(`${path}/close`)).send({ ...evidence, otp: '482193' }).expect(400);
    await authorize(client.put(`${path}/closure-evidence`)).send({ ...evidence, endOdometerReading: 99 }).expect(400);
    await authorize(client.put(`${path}/closure-evidence`)).send({ ...evidence, endOdometerPhotoPath: `trip-evidence/${randomUUID()}/${trip.id}/${randomUUID()}` }).expect(400);
    await authorize(client.put(`${path}/closure-evidence`)).send({ ...evidence, otp: '482193' }).expect(400);
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
    expect((await progress(trip.id))).toMatchObject({
      status: 'ongoing', endOdometerReading: null, hasCloseSelfie: true,
      closureProgress: { evidenceSubmitted: true, otpRequired: true, emailStatus: 'NOT_REQUESTED', nextStep: 'REQUEST_OTP' },
    });

    const queued = await Promise.all([1, 2].map(() => authorize(client.post(`${path}/closure-otp`)).expect(200)));
    expect(queued[0].body.data).toEqual(queued[1].body.data);
    const delivery = await db.tripOtpEmail.findUniqueOrThrow({ where: { tripId: trip.id } });
    expect(delivery).toMatchObject({ email: 'receiver@example.test', status: 'PENDING' });
    expect((await progress(trip.id))?.closureProgress).toEqual({
      expenseCount: 1, zeroExpensesConfirmed: false, evidenceSubmitted: true, otpRequired: true,
      emailStatus: 'PENDING', emailLinkExpiresAt: delivery.expiresAt.toISOString(), nextStep: 'ENTER_OTP',
    });
    const receiptPath = `trip-expense-receipts/${driverId}/${trip.id}/${randomUUID()}`;
    await authorize(client.post(`${path}/expenses`)).send({ type: 'toll', amount: 25, receiptPath }).expect(200);
    expect((await progress(trip.id))?.closureProgress).toMatchObject({ expenseCount: 2, nextStep: 'ENTER_OTP' });
    await authorize(client.post(`${path}/close`)).send({ otp: '111111' }).expect(400);
    const closed = await Promise.all([1, 2].map(() => authorize(api().post(`${path}/close`)).send({ otp: '482193' })));
    expect(closed.map(response => response.status).sort()).toEqual([200, 409]);
    expect(closed.find(response => response.status === 200)?.body.data).toMatchObject({
      status: 'closed', endOdometerReading: 120, walletCreditAmount: 300,
    });
    expect(await db.financialTransaction.count({ where: { referenceId: trip.id, category: 'TRIP_EARNING' } })).toBe(1);
    expect(await db.order.findUnique({ where: { id: trip.orderId! } })).toMatchObject({ status: 'COMPLETED' });
    expect(await progress(trip.id)).toBeUndefined();
  });

  it('recovers zero-expense confirmation and prevents close against concurrently edited evidence', async () => {
    const { trip, path, selfiePath, evidence } = await fixture('OTHER_WORKS');
    const client = api();
    await authorize(client.put(`${path}/expenses/zero`)).expect(200);
    await authorize(client.put(`${path}/expenses/zero`)).send({}).expect(200);
    expect((await progress(trip.id))?.closureProgress).toMatchObject({
      expenseCount: 0, zeroExpensesConfirmed: true, nextStep: 'CLOSURE_EVIDENCE',
    });
    await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath, deferOtpEmail: true }).expect(200);
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
    const notRequired = await authorize(client.post(`${path}/closure-otp`)).expect(200);
    expect(notRequired.body.data).toMatchObject({ emailStatus: 'NOT_REQUIRED', nextStep: 'READY_TO_CLOSE' });

    const gate = new EventEmitter();
    const checkingEvidence = once(gate, 'checking evidence');
    const release = once(gate, 'release');
    const paused = api(undefined, async () => {
      gate.emit('checking evidence');
      await release;
      return uploadedImage();
    });
    const staleClose = authorize(paused.post(`${path}/close`)).expect(409).then(response => response);
    await checkingEvidence;
    try {
      await authorize(client.put(`${path}/closure-evidence`)).send({ ...evidence, endOdometerReading: 121 }).expect(200);
    } finally {
      gate.emit('release');
    }
    await staleClose;
    const complete = await authorize(client.post(`${path}/close`)).expect(200);
    expect(complete.body.data).toMatchObject({ status: 'closed', endOdometerReading: 121 });
    expect(await db.tripOtpEmail.count({ where: { tripId: trip.id } })).toBe(0);
  });

  it('saves and corrects Other Works answers and checks the latest checklist at final close', async () => {
    const { trip, path, selfiePath, evidence } = await fixture('OTHER_WORKS', 'checklist@example.test');
    const required = { id: 'bill', label: 'Fuel bill', type: 'photo', required: true };
    const optional = { label: 'Attendant', type: 'text', required: false };
    await db.trip.update({ where: { id: trip.id }, data: {
      status: 'ASSIGNED', otpRequired: true, customChecklistConfig: [required, optional],
    } });
    const client = api();
    const patch = (item: object) => authorize(client.patch(`${path}/checklist`)).send(item);
    const photoPath = `trip-evidence/${driverId}/${trip.id}/${randomUUID()}`;
    const bill = { id: 'bill', completed: true, photoPath };
    const attendant = { label: 'Attendant', completed: true, value: 'Raju' };
    const close = (requestClient = client) => authorize(requestClient.post(`${path}/close`)).send({ otp: '482193' });

    await client.patch(`${path}/checklist`).send(bill).expect(401);
    const foreignToken = await driverTokenService.issueAccessToken(randomUUID(), 'ACTIVE');
    await client.patch(`${path}/checklist`).set('Authorization', `Bearer ${foreignToken}`).send(bill).expect(404);
    await patch(bill).expect(409);
    const startLocation = { latitude: 9.978201, longitude: 76.284301 };
    const started = await authorize(client.post(`${path}/start`)).send({
      selfiePath: `trip-start-selfies/${driverId}/${trip.id}/${randomUUID()}`,
      startOdometerReading: 100, startOdometerPhotoPath: evidence.endOdometerPhotoPath,
      location: startLocation,
    }).expect(200);
    expect(started.body.data.customChecklistItems).toEqual([]);
    expect(started.body.data.startLocation).toEqual(startLocation);
    expect((await progress(trip.id))?.startLocation).toEqual(startLocation);
    await patch({ ...bill, type: 'checkbox' }).expect(400);
    await patch({ ...bill, photoPath: `trip-evidence/${driverId}/${randomUUID()}/${randomUUID()}` }).expect(400);

    await authorize(client.put(`${path}/expenses/zero`)).expect(200);
    await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath, deferOtpEmail: true }).expect(200);
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
    const requested = await authorize(client.post(`${path}/closure-otp`)).expect(200);
    expect(requested.body.data).toMatchObject({ otpRequired: true, emailStatus: 'PENDING' });
    const incomplete = await close().expect(400);
    expect(incomplete.body.error.details).toEqual({ missingChecklistItems: [required] });

    await Promise.all([patch(bill).expect(200), patch(attendant).expect(200)]);
    const saved = (await progress(trip.id))?.customChecklistItems;
    expect(saved).toHaveLength(2);
    expect(saved).toEqual(expect.arrayContaining([
      { ...bill, label: 'Fuel bill', type: 'photo' },
      { ...attendant, id: '', type: 'text' },
    ]));

    const gate = new EventEmitter();
    const checkingEvidence = once(gate, 'checking evidence');
    const release = once(gate, 'release');
    const paused = api(undefined, async () => {
      gate.emit('checking evidence');
      await release;
      return uploadedImage();
    });
    const staleClose = close(paused).then(response => response);
    await Promise.race([
      checkingEvidence,
      staleClose.then((response) => { throw new Error(`Close returned ${response.status} before checking evidence`); }),
    ]);
    try {
      await patch({ id: 'bill', completed: false }).expect(200);
    } finally {
      gate.emit('release');
    }
    expect((await staleClose).status).toBe(409);
    await close().expect(400);

    const corrected = { ...bill, photoPath: `trip-evidence/${driverId}/${trip.id}/${randomUUID()}` };
    await patch(corrected).expect(200);
    const closed = await close().expect(200);
    expect(closed.body.data.customChecklistItems).toContainEqual({ ...corrected, label: 'Fuel bill', type: 'photo' });
    await patch(bill).expect(409);
  });

  it('retries failed and expired deliveries, preserving the receiver code and retiring old links', async () => {
    const { trip, path, selfiePath, evidence } = await fixture('DELIVERY', 'receiver@example.test');
    let now = new Date();
    const clock = () => now;
    const client = api(clock);
    await authorize(client.put(`${path}/expenses/zero`)).expect(200);
    await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath }).expect(200);
    const legacy = await db.tripOtpEmail.findUniqueOrThrow({ where: { tripId: trip.id } });
    await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
    await authorize(client.post(`${path}/closure-otp`)).expect(200);
    const existing = await db.tripOtpEmail.findUniqueOrThrow({ where: { tripId: trip.id } });
    expect(existing.id).toBe(legacy.id);
    await db.tripOtpEmail.update({ where: { tripId: trip.id }, data: { status: 'FAILED', email: null, nextAttemptAt: now } });
    const coolingDown = await authorize(client.post(`${path}/closure-otp`)).expect(200);
    expect(coolingDown.body.data.emailStatus).toBe('FAILED');
    now = new Date(now.getTime() + 60_000);
    const requeued = await authorize(client.post(`${path}/closure-otp`)).expect(200);
    expect(requeued.body.data.emailStatus).toBe('PENDING');
    const retried = await db.tripOtpEmail.findUniqueOrThrow({ where: { tripId: trip.id } });
    expect(retried.id).not.toBe(existing.id);
    const emails = new TripOtpEmailRepository(db);
    expect(await emails.findActiveOtp(existing.id, now)).toBeNull();
    expect(await emails.findActiveOtp(retried.id, now)).toMatchObject({ otp: '482193' });
    now = retried.expiresAt;
    expect((await progress(trip.id, clock))?.closureProgress?.emailStatus).toBe('EXPIRED');
    const renewed = await authorize(client.post(`${path}/closure-otp`)).expect(200);
    expect(renewed.body.data.emailStatus).toBe('PENDING');
    expect(renewed.body.data.emailLinkExpiresAt).not.toBe(retried.expiresAt.toISOString());
  });

  it.each([['recipient missing', undefined, true], ['delivery disabled', 'receiver@example.test', false]] as const)(
    'keeps saved evidence and allows the existing OTP with %s', async (_scenario, email, emailEnabled) => {
      const { trip, path, selfiePath, evidence } = await fixture('DELIVERY', email);
      const client = api(undefined, undefined, emailEnabled);
      await authorize(client.put(`${path}/expenses/zero`)).expect(200);
      await authorize(client.post(`${path}/end-selfie/verify`)).send({ selfiePath, deferOtpEmail: true }).expect(200);
      await authorize(client.put(`${path}/closure-evidence`)).send(evidence).expect(200);
      const unavailable = await authorize(client.post(`${path}/closure-otp`)).expect(200);
      expect(unavailable.body.data).toMatchObject({ evidenceSubmitted: true, emailStatus: 'UNAVAILABLE', nextStep: 'ENTER_OTP' });
      expect(await db.tripOtpEmail.count({ where: { tripId: trip.id } })).toBe(0);
      await authorize(client.post(`${path}/close`)).send({ otp: '482193' }).expect(200);
    },
  );
});
