/**
 * ==============================================================================
 * Shared Honeypot Bot Trap Middleware
 * Location: src/shared/middleware/honeypot.middleware.ts
 * Adheres to Section 19 of architecture.md and agent.md
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { sendError } from '@/shared/utils/response.util.js';
import { logger } from '@/shared/utils/logger.util.js';

export async function honeypotTrap(req: Request, res: Response, next: NextFunction): Promise<void> {
  const honeypotFields = ['_hp_company_url', '_hp_website', '_hp_fax_number', 'website_url_hp'];
  let isBot = false;

  if (req.body && typeof req.body === 'object') {
    for (const field of honeypotFields) {
      if (req.body[field] && typeof req.body[field] === 'string' && req.body[field].trim().length > 0) {
        isBot = true;
        break;
      }
    }
  }

  if (isBot) {
    // Artificial 2,500ms tarpit delay to exhaust malicious bot thread pools
    await new Promise((resolve) => setTimeout(resolve, 2500));

    logger.warn(
      { ip: req.ip || req.socket.remoteAddress, path: req.originalUrl },
      '[SECURITY] BOT_HONEYPOT_TRIGGERED'
    );

    sendError(res, 'INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    return;
  }

  // Clean honeypot fields from req.body before reaching domain controllers
  if (req.body && typeof req.body === 'object') {
    for (const field of honeypotFields) {
      delete req.body[field];
    }
  }

  next();
}
