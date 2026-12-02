import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PrismaDriverTripsRepository } from '@modules/driver-trips/repositories/driver-trips.repository.js';
import { TripOtpEmailRepository } from '@modules/driver-trips/repositories/trip-otp-email.repository.js';
import { createTripOtpLinkRouter } from '@modules/driver-trips/routes/trip-otp-link.routes.js';
import { signTripOtpLink } from '@modules/driver-trips/services/trip-otp-link.service.js';
import { EmailUtil } from '@shared/utils/email.util.js';
import { logger } from '@shared/utils/logger.util.js';
import { sendPendingTripOtpEmail } from '../../src/jobs/trip-otp-email.job.js';

const secret = 'test-secret-for-trip-otp-links-only';
const origin = 'https://api.example.test';
const testDatabase = process.env.TRIP_OTP_TEST_DATABASE_URL;
const db = testDatabase ? new PrismaClient({ datasources: { db: { url: testDatabase } } }) : undefined;
afterAll(async () => { await db?.$disconnect(); });

it.each([
  ['development', 'http://localhost:3000', true],
  ['test', 'http://localhost:3000', true],
  ['development', 'http://localhost.example.test:3000', false],
  ['development', 'http://localhost:3000/trip-otp', false],
  ['production', 'http://localhost:3000', false],
] as const)('validates trip OTP origin in %s for %s', async (environment, linkOrigin, allowed) => {
  vi.stubEnv('NODE_ENV', environment);
  vi.stubEnv('TRIP_OTP_PUBLIC_ORIGIN', linkOrigin);
  vi.stubEnv('TRIP_OTP_LINK_SECRET', secret);
  vi.resetModules();
  try {
    const config = import('@config/env.config.js');
    if (allowed) await expect(config).resolves.toMatchObject({ env: { TRIP_OTP_PUBLIC_ORIGIN: linkOrigin } });
    else await expect(config).rejects.toThrow('TRIP_OTP_PUBLIC_ORIGIN: Must be an HTTPS origin');
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

function receiverApi(repository: Pick<TripOtpEmailRepository, 'findActiveOtp'>) {
  const app = express();
  app.use(express.json());
  app.use('/trip-otp', createTripOtpLinkRouter(repository, secret));
  return request(app);
}

it('validates the public token before looking up or revealing the OTP', async () => {
  const findActiveOtp = vi.fn().mockResolvedValue({ tripCode: 'TRIP-1', otp: '001234' });
  const api = receiverApi({ findActiveOtp });
  const id = randomUUID();
  const token = signTripOtpLink(id, secret);
  for (const invalid of [signTripOtpLink(id, 'another secret'), token + '\n', '']) {
    await api.post('/trip-otp').send({ token: invalid }).expect(404);
  }
  await api.post('/trip-otp').send({ token, extra: true }).expect(404);
  expect(findActiveOtp).not.toHaveBeenCalled();
  await api.get('/trip-otp').expect(200).expect('Cache-Control', 'no-store');
  await api.post('/trip-otp').send({ token }).expect(200, { tripCode: 'TRIP-1', otp: '001234' });
  expect(findActiveOtp).toHaveBeenCalledWith(id, expect.any(Date));
});

it('skips missing codes, retries confirmed throttles, and records uncertain submissions', async () => {
  const now = new Date();
  const pending = [0, 1, 2, 3, 4].map(() => ({
    id: randomUUID(), email: 'receiver@example.test', attempts: 0,
  }));
  pending[3].attempts = 2;
  const queue = {
    expireAndFindPending: vi.fn().mockResolvedValue(pending),
    claim: vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
    findActiveOtp: vi.fn().mockResolvedValue({ tripCode: 'TRIP-1', otp: '001234' }).mockResolvedValueOnce(null),
    finish: vi.fn().mockResolvedValue(undefined),
  };
  const sendEmail = vi.fn()
    .mockResolvedValueOnce({ success: false, statusCode: 429 })
    .mockResolvedValueOnce({ success: false, statusCode: 429 })
    .mockRejectedValueOnce(new Error('timeout'));
  await sendPendingTripOtpEmail(queue, { sendEmail }, () => now);
  expect(sendEmail).toHaveBeenCalledTimes(3);
  expect(queue.finish.mock.calls).toEqual([
    [pending[1].id, 'FAILED', now],
    [pending[2].id, 'PENDING', new Date(now.getTime() + 30_000)],
    [pending[3].id, 'FAILED', now],
    [pending[4].id, 'UNCERTAIN', now],
  ]);
});

it('keeps sensitive email content out of provider failure logs', async () => {
  const url = `${origin}/trip-otp#${signTripOtpLink(randomUUID(), secret)}`;
  const fetchEmail = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(url, { status: 429 }));
  const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
  try {
    const result = await new EmailUtil('test-key', 'sender@example.test').sendEmail({
      toEmail: 'receiver@example.test',
      subject: 'Trip closure',
      htmlContent: `<a href="${url}">View code</a>`,
      sensitive: true,
    });
    expect(result).toEqual({ success: false, error: 'Brevo API returned status 429', statusCode: 429 });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith({ statusCode: 429 }, 'Brevo email dispatch returned non-2xx response');
    expect(fetchEmail).toHaveBeenCalledOnce();
  } finally {
    fetchEmail.mockRestore();
    warn.mockRestore();
  }
});

describe.skipIf(!db)('OTP email on PostgreSQL', () => {
  it('queues once at verified arrival, targets each recipient, and expires the live code', async () => {
    const database = db!;
    const driver = await database.driver.create({
      data: {
        driverCode: randomUUID().slice(0, 20),
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
      },
    });
    const trips = new PrismaDriverTripsRepository(database, undefined, true);
    const queue = new TripOtpEmailRepository(database);
    const order = await database.order.create({
      data: { code: randomUUID().slice(0, 20), contact: { create: { contactEmail: 'receiver@example.test' } } },
    });
    const makeTrip = (entityType: 'B2B' | 'B2C', category: 'DELIVERY' | 'RETURN' | 'OTHER_WORKS') =>
      database.trip.create({
        data: {
          code: randomUUID().slice(0, 20),
          driverId: driver.id,
          company: 'Fixture',
          status: 'ONGOING',
          scheduledAt: new Date(),
          entityType,
          category,
          otpRequired: category !== 'OTHER_WORKS',
          execution: { create: { dropOtp: '1234', yardReceiverOtp: category === 'RETURN' ? '654321' : null } },
          ...(entityType === 'B2C' && {
            b2cDetail: { create: { customerName: 'Customer', customerPhone: '9876543211', customerEmail: 'customer@example.test', trackingToken: randomUUID() } },
          }),
          ...(category === 'RETURN' && { orderId: order.id }),
        },
      });

    try {
      const [retail, returning, noOtp, noEmail] = await Promise.all([
        makeTrip('B2C', 'DELIVERY'), makeTrip('B2B', 'RETURN'), makeTrip('B2B', 'OTHER_WORKS'), makeTrip('B2B', 'DELIVERY'),
      ]);
      expect(await trips.setCloseSelfiePath(retail.id, randomUUID(), 'wrong-driver')).toBe(false);
      expect(await database.tripOtpEmail.count({ where: { tripId: retail.id } })).toBe(0);
      await Promise.all([retail, retail, returning, noOtp, noEmail].map(trip =>
        trips.setCloseSelfiePath(trip.id, driver.id, 'verified-selfie'),
      ));
      const deliveries = await database.tripOtpEmail.findMany({ where: { tripId: { in: [retail.id, returning.id, noOtp.id, noEmail.id] } } });
      expect(deliveries).toHaveLength(3);
      expect(deliveries.find(row => row.tripId === noEmail.id)).toMatchObject({ status: 'FAILED', email: null });
      const retailEmail = deliveries.find(row => row.tripId === retail.id)!;
      const returnEmail = deliveries.find(row => row.tripId === returning.id)!;
      const sendEmail = vi.fn().mockResolvedValue({ success: true, messageId: '<sample@example.test>' });
      await Promise.all([
        sendPendingTripOtpEmail(queue, { sendEmail }),
        sendPendingTripOtpEmail(queue, { sendEmail }),
      ]);
      const instruction = 'Share this code with your HireD driver when you are ready to close the trip.';
      for (const [address, code] of [['customer@example.test', '001234'], ['receiver@example.test', '654321']]) {
        expect(sendEmail).toHaveBeenCalledWith({
          toEmail: address,
          subject: 'Your HireD trip closure code',
          htmlContent: `<p>Your trip closure code is <strong>${code}</strong>.</p><p>${instruction}</p>`,
          textContent: `Your trip closure code is ${code}.\n\n${instruction}`,
          sensitive: true,
        });
      }
      expect(sendEmail).toHaveBeenCalledTimes(2);
      expect(await database.tripOtpEmail.findUnique({ where: { id: retailEmail.id } }))
        .toMatchObject({ email: null, status: 'ACCEPTED', attempts: 1, messageId: '<sample@example.test>' });

      const api = receiverApi(queue);
      const read = (id: string) => api.post('/trip-otp').send({ token: signTripOtpLink(id, secret) });
      await read(retailEmail.id).expect(200, { tripCode: retail.code, otp: '001234' });
      await read(returnEmail.id).expect(200, { tripCode: returning.code, otp: '654321' });
      expect(await queue.findActiveOtp(returnEmail.id, returnEmail.expiresAt)).toBeNull();
      await database.trip.update({ where: { id: retail.id }, data: { status: 'CLOSED' } });
      await read(retailEmail.id).expect(404);
    } finally {
      await database.trip.deleteMany({ where: { driverId: driver.id } });
      await database.order.delete({ where: { id: order.id } });
      await database.driver.delete({ where: { id: driver.id } });
      await database.user.delete({ where: { id: driver.userId } });
    }
  });
});
