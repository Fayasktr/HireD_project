import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_PATTERN = /^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.([\w-]{43})$/;

export function signTripOtpLink(id: string, secret: string): string {
  const signature = createHmac('sha256', secret).update(id).digest('base64url');
  return `${id}.${signature}`;
}

export function verifyTripOtpLink(token: string, secret: string): string | null {
  const match = TOKEN_PATTERN.exec(token);
  if (!match || match[0] !== token) return null;
  const id = match[1];
  const expected = signTripOtpLink(id, secret);
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected)) ? id : null;
}
