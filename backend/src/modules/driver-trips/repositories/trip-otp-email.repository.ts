import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, TripOtpEmailStatus } from '@prisma/client';
import { generateSixDigitOtp, normalizeSixDigitOtp, tripClosureOtpField } from '@/shared/utils/otp.util.js';
import { z } from 'zod';

const LINK_LIFETIME_MS = 24 * 60 * 60 * 1000;
const FAILED_RETRY_COOLDOWN_MS = 60_000;
const recipientEmailSchema = z.string().trim().email().max(255);

export function tripOtpRecipient(trip: {
  entityType: string;
  b2cDetail?: { customerEmail: string | null } | null;
  order?: { contact?: { contactEmail: string | null } | null } | null;
}): string | null {
  const contact = trip.entityType === 'B2C' ? trip.b2cDetail?.customerEmail : trip.order?.contact?.contactEmail;
  const parsed = recipientEmailSchema.safeParse(contact);
  return parsed.success ? parsed.data : null;
}

export class TripOtpEmailRepository {
  constructor(private readonly db: PrismaClient) {}

  async findActiveOtp(id: string, now: Date) {
    const delivery = await this.db.tripOtpEmail.findFirst({
      where: { id, expiresAt: { gt: now }, trip: { status: 'ONGOING' } },
      select: {
        trip: {
          select: {
            code: true,
            entityType: true,
            category: true,
            otpRequired: true,
            execution: { select: { dropOtp: true, b2cLinkOtp: true, yardReceiverOtp: true } },
          },
        },
      },
    });
    if (!delivery) return null;
    const { trip } = delivery;
    const field = tripClosureOtpField(trip);
    const otp = field && (trip.execution?.[field] ?? trip.execution?.dropOtp);
    return otp && /^\d{6}$/.test(otp) ? { tripCode: trip.code, otp } : null;
  }

  async expireAndFindPending(now: Date) {
    await this.db.tripOtpEmail.updateMany({
      where: {
        status: 'PENDING',
        OR: [{ expiresAt: { lte: now } }, { trip: { status: { not: 'ONGOING' } } }],
      },
      data: { status: 'EXPIRED', email: null },
    });
    // A crashed worker may have sent the email before recording the response.
    await this.db.tripOtpEmail.updateMany({
      where: { status: 'SENDING', nextAttemptAt: { lte: now } },
      data: { status: 'UNCERTAIN', email: null },
    });
    return this.db.tripOtpEmail.findMany({
      where: { status: 'PENDING', nextAttemptAt: { lte: now }, expiresAt: { gt: now } },
      orderBy: { nextAttemptAt: 'asc' },
      take: 25,
      select: { id: true, email: true, attempts: true },
    });
  }

  async claim(id: string, now: Date): Promise<boolean> {
    const result = await this.db.tripOtpEmail.updateMany({
      where: { id, status: 'PENDING', expiresAt: { gt: now }, nextAttemptAt: { lte: now }, trip: { status: 'ONGOING' } },
      data: { status: 'SENDING', attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + 120_000) },
    });
    return result.count === 1;
  }

  async finish(id: string, status: TripOtpEmailStatus, nextAttemptAt: Date, messageId?: string) {
    await this.db.tripOtpEmail.updateMany({
      where: { id, status: 'SENDING' },
      data: { status, nextAttemptAt, messageId, ...(status !== 'PENDING' && { email: null }) },
    });
  }
}

export async function enqueueTripOtpEmail(
  tx: Prisma.TransactionClient, tripId: string, now: Date, explicit = false,
): Promise<void> {
  const trip = await tx.trip.findUniqueOrThrow({
    where: { id: tripId },
    select: {
      entityType: true,
      category: true,
      otpRequired: true,
      otpEmail: { select: { status: true, expiresAt: true, nextAttemptAt: true } },
      execution: { select: { dropOtp: true, yardReceiverOtp: true, b2cLinkOtp: true } },
      b2cDetail: { select: { customerEmail: true } },
      order: {
        select: {
          deliveryOtp: true,
          yardReceiverOtp: true,
          contact: { select: { contactEmail: true } },
        },
      },
    },
  });
  const field = tripClosureOtpField(trip);
  const recipient = tripOtpRecipient(trip);
  if (!field || (explicit && !recipient)) return;
  if (trip.otpEmail) {
    const { status, expiresAt, nextAttemptAt } = trip.otpEmail;
    const failedCanRetry = status === 'FAILED' && now.getTime() >= nextAttemptAt.getTime() + FAILED_RETRY_COOLDOWN_MS;
    if (!explicit || (expiresAt > now && status !== 'EXPIRED' && !failedCanRetry)) return;
  }

  const orderOtp = field === 'yardReceiverOtp'
    ? trip.order?.yardReceiverOtp ?? trip.order?.deliveryOtp
    : trip.order?.deliveryOtp;
  const previous = normalizeSixDigitOtp(trip.execution?.[field] ?? trip.execution?.dropOtp ?? orderOtp);
  const otp = previous && /^\d{6}$/.test(previous) ? previous : generateSixDigitOtp();
  const storedField = trip.execution?.[field] == null ? 'dropOtp' : field;
  if (trip.execution?.[storedField] !== otp) {
    await tx.tripExecution.update({ where: { tripId }, data: { [storedField]: otp } });
  }

  const delivery = {
    email: recipient,
    status: recipient ? 'PENDING' as const : 'FAILED' as const,
    expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS),
    nextAttemptAt: now,
  };
  await tx.tripOtpEmail.upsert({
    where: { tripId },
    create: { tripId, ...delivery },
    update: { id: randomUUID(), ...delivery, attempts: 0, messageId: null },
  });
}

