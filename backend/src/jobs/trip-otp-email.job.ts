import type { PrismaClient } from '@prisma/client';
import { isBrevoEmailConfigured } from '@/config/env.config.js';
import { brevoEmailService, type IEmailService, type SendEmailResult } from '@/shared/utils/email.util.js';
import { logger } from '@/shared/utils/logger.util.js';
import { TripOtpEmailRepository } from '@/modules/driver-trips/index.js';

const POLL_MS = 5_000;
const MAX_ATTEMPTS = 3;

type EmailQueue = Pick<TripOtpEmailRepository, 'expireAndFindPending' | 'claim' | 'findActiveOtp' | 'finish'>;

export async function sendPendingTripOtpEmail(
  queue: EmailQueue,
  emailService: Pick<IEmailService, 'sendEmail'>,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const pending = await queue.expireAndFindPending(clock());
  for (const delivery of pending) {
    const now = clock();
    if (!(await queue.claim(delivery.id, now))) continue;
    if (!delivery.email) {
      await queue.finish(delivery.id, 'FAILED', now);
      continue;
    }
    const activeOtp = await queue.findActiveOtp(delivery.id, now);
    if (!activeOtp) {
      await queue.finish(delivery.id, 'FAILED', now);
      continue;
    }
    const instruction = 'Share this code with your HireD driver when you are ready to close the trip.';
    let result: SendEmailResult;
    try {
      result = await emailService.sendEmail({
        toEmail: delivery.email,
        subject: 'Your HireD trip closure code',
        textContent: `Your trip closure code is ${activeOtp.otp}.\n\n${instruction}`,
        htmlContent: `<p>Your trip closure code is <strong>${activeOtp.otp}</strong>.</p><p>${instruction}</p>`,
        sensitive: true,
      });
    } catch {
      result = { success: false };
    }
    if (result.success) {
      await queue.finish(delivery.id, 'ACCEPTED', clock(), result.messageId);
      continue;
    }
    const status = result.statusCode;
    const retry = status === 429 && delivery.attempts + 1 < MAX_ATTEMPTS;
    const rejected = status !== undefined && status >= 400 && status < 500 && status !== 408;
    await queue.finish(
      delivery.id,
      retry ? 'PENDING' : rejected ? 'FAILED' : 'UNCERTAIN',
      new Date(clock().getTime() + (retry ? 30_000 : 0)),
    );
    if (!retry) logger.warn({ deliveryId: delivery.id, status }, 'Trip OTP email submission failed');
  }
}

export function startTripOtpEmailJob(db: PrismaClient): () => void {
  if (!isBrevoEmailConfigured) return () => undefined;

  const queue = new TripOtpEmailRepository(db);
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await sendPendingTripOtpEmail(queue, brevoEmailService);
    } catch {
      logger.error('Trip OTP email queue sweep failed');
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), POLL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
