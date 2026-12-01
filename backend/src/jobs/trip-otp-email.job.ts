import type { PrismaClient } from '@prisma/client';
import { env } from '@config/env.config.js';
import { brevoEmailService, type IEmailService, type SendEmailResult } from '@shared/utils/email.util.js';
import { logger } from '@shared/utils/logger.util.js';
import { TripOtpEmailRepository, signTripOtpLink } from '@modules/driver-trips/index.js';

const POLL_MS = 5_000;
const MAX_ATTEMPTS = 3;

type EmailQueue = Pick<TripOtpEmailRepository, 'expireAndFindPending' | 'claim' | 'finish'>;

export async function sendPendingTripOtpEmail(
  queue: EmailQueue,
  config: { origin: string; secret: string },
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
    const url = new URL('/trip-otp', config.origin);
    url.hash = signTripOtpLink(delivery.id, config.secret);
    const link = url.href.replace(/"/g, '&quot;');
    const instruction = 'Open the link and read the code to your HireD driver to close the trip.';
    const expiry = 'This link expires when the trip closes or after 24 hours.';
    let result: SendEmailResult;
    try {
      result = await emailService.sendEmail({
        toEmail: delivery.email,
        subject: 'Your HireD trip closure code',
        textContent: `${instruction}\n\n${url.href}\n\n${expiry}`,
        htmlContent: `<p>${instruction}</p><p><a href="${link}">View closure code</a></p><p>${expiry}</p>`,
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
  const { TRIP_OTP_PUBLIC_ORIGIN: origin, TRIP_OTP_LINK_SECRET: secret } = env;
  if (!origin || !secret) return () => undefined;

  const queue = new TripOtpEmailRepository(db);
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await sendPendingTripOtpEmail(queue, { origin, secret }, brevoEmailService);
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
