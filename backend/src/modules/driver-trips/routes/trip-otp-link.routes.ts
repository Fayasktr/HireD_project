import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import type { TripOtpEmailRepository } from '../repositories/trip-otp-email.repository.js';
import { verifyTripOtpLink } from '../services/trip-otp-link.service.js';

const bodySchema = z.object({ token: z.string().max(80) }).strict();
const unavailable = 'This trip link is unavailable or has expired.';

const script = `
const status = document.getElementById('status');
const token = location.hash.slice(1);
async function showOtp() {
  try {
    const response = await fetch(location.pathname, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) {
      status.textContent = response.status === 404 ? '${unavailable}' : 'Unable to load the code. Please try again.';
      return;
    }
    const { tripCode, otp } = await response.json();
    document.getElementById('code').textContent = otp;
    status.textContent = 'Read this code to your HireD driver to close trip ' + tripCode + '.';
  } catch {
    status.textContent = 'Unable to load the code. Check your connection and refresh.';
  }
}
if (token) void showOtp();
else status.textContent = '${unavailable}';
`;
const scriptHash = createHash('sha256').update(script).digest('base64');

export function createTripOtpLinkRouter(repository: Pick<TripOtpEmailRepository, 'findActiveOtp'>, secret: string) {
  const router = Router();
  const requests = new Map<string, number>();
  let windowEndsAt = 0;

  router.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': `default-src 'none'; script-src 'sha256-${scriptHash}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`,
    });
    next();
  });
  router.get('/', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>HireD Trip Closure</title></head><body><main><h1>HireD trip closure</h1>
<p id="status" role="status">Loading your closure code…</p><strong id="code"></strong>
<noscript>Enable JavaScript to view the closure code.</noscript></main><script>${script}</script></body></html>`);
  });
  router.post('/', asyncHandler(async (req, res) => {
    const now = new Date();
    if (now.getTime() >= windowEndsAt) {
      requests.clear();
      windowEndsAt = now.getTime() + 60_000;
    }
    const ip = req.ip ?? 'unknown';
    const count = requests.get(ip) ?? 0;
    // shortcut: per-process limits, use a shared limiter if this route needs a global limit.
    if (count >= 30 || (!count && requests.size >= 4096)) {
      res.set('Retry-After', String(Math.ceil((windowEndsAt - now.getTime()) / 1000)));
      res.status(429).json({ message: 'Please try again in a minute.' });
      return;
    }
    requests.set(ip, count + 1);
    const body = bodySchema.safeParse(req.body);
    const id = body.success ? verifyTripOtpLink(body.data.token, secret) : null;
    const otp = id ? await repository.findActiveOtp(id, now) : null;
    if (!otp) {
      res.status(404).json({ message: unavailable });
      return;
    }
    res.json(otp);
  }));
  return router;
}
