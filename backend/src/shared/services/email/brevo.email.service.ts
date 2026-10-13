/**
 * ==============================================================================
 * Brevo Email Service Implementation
 * File: brevo.email.service.ts (Full Dot Notation per agent.md)
 * Transactional Email Provider using Brevo REST API v3
 * ==============================================================================
 */

import { env } from '../../../config/env.config.js';
import { logger } from '../../utils/logger.util.js';
import { IEmailService, SendCompanyWelcomeEmailInput, SendEmailResult } from './email.types.js';

export class BrevoEmailService implements IEmailService {
  private readonly apiUrl = 'https://api.brevo.com/v3/smtp/email';
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor(
    apiKey: string = env.BREVO_API_KEY,
    senderEmail: string = env.BREVO_SENDER_EMAIL,
    senderName: string = env.BREVO_SENDER_NAME
  ) {
    this.apiKey = apiKey;
    this.senderEmail = senderEmail;
    this.senderName = senderName;
  }

  /**
   * Generates modern responsive HTML email for new corporate company partners
   */
  private generateWelcomeHtml(input: SendCompanyWelcomeEmailInput): string {
    const { companyName, toName, toEmail, password, driverSplitPercent, companySplitPercent } = input;
    const splitInfo =
      driverSplitPercent !== undefined && companySplitPercent !== undefined
        ? `<div style="background-color: #f3f4f6; padding: 12px 16px; border-radius: 6px; margin: 16px 0;">
            <p style="margin: 0; color: #4b5563; font-size: 14px;"><strong>Agreed Revenue Split:</strong></p>
            <p style="margin: 4px 0 0; color: #111827; font-size: 15px;">Driver: <strong>${driverSplitPercent}%</strong> | Company: <strong>${companySplitPercent}%</strong></p>
          </div>`
        : '';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to HireD</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow: hidden;" cellspacing="0" cellpadding="0">
          <!-- Header -->
          <tr>
            <td style="background-color: #1e3a8a; padding: 28px 32px; text-align: left;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">HireD Logistics Platform</h1>
              <p style="margin: 6px 0 0; color: #bfdbfe; font-size: 14px;">Enterprise B2B Partner Portal</p>
            </td>
          </tr>
          
          <!-- Content Body -->
          <tr>
            <td style="padding: 32px;">
              <h2 style="margin: 0 0 16px; color: #111827; font-size: 18px; font-weight: 600;">Welcome, ${toName}!</h2>
              <p style="margin: 0 0 16px; color: #374151; font-size: 15px; line-height: 1.5;">
                We are pleased to inform you that your corporate account for <strong>${companyName}</strong> has been created on the <strong>HireD Platform</strong>.
              </p>
              
              <!-- Credentials Box -->
              <div style="border: 1px solid #e5e7eb; border-left: 4px solid #2563eb; background-color: #f8fafc; padding: 18px 20px; border-radius: 6px; margin: 20px 0;">
                <p style="margin: 0 0 10px; color: #1e293b; font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Your Corporate Credentials</p>
                <table style="width: 100%; font-size: 14px; color: #334155;" cellspacing="0" cellpadding="4">
                  <tr>
                    <td style="width: 140px; color: #64748b;">Company Name:</td>
                    <td style="font-weight: 600; color: #0f172a;">${companyName}</td>
                  </tr>
                  <tr>
                    <td style="color: #64748b;">Login Email:</td>
                    <td style="font-weight: 600; color: #0f172a;">${toEmail}</td>
                  </tr>
                  <tr>
                    <td style="color: #64748b;">Temporary Password:</td>
                    <td>
                      <code style="background-color: #e2e8f0; color: #0f172a; padding: 4px 8px; border-radius: 4px; font-size: 15px; font-family: monospace; font-weight: bold;">${password}</code>
                    </td>
                  </tr>
                </table>
              </div>

              ${splitInfo}

              <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 14px 18px; margin: 20px 0;">
                <p style="margin: 0; color: #92400e; font-size: 13px; line-height: 1.4;">
                  <strong>Note:</strong> Your account is currently in a <em>pending activation</em> state while our compliance team verifies your business details. You will receive an operational confirmation once fully activated.
                </p>
              </div>

              <p style="margin: 24px 0 0; color: #4b5563; font-size: 14px; line-height: 1.5;">
                For your security, please change your password upon initial sign in. If you have any inquiries, contact our operations desk at <a href="mailto:${this.senderEmail}" style="color: #2563eb; text-decoration: none;">${this.senderEmail}</a>.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f3f4f6; padding: 20px 32px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0; color: #6b7280; font-size: 12px;">
                &copy; 2026 HireD Logistics Platform &bull; Built for Buildathon 2026
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();
  }

  /**
   * Dispatches welcome email via Brevo REST API v3
   */
  public async sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult> {
    try {
      const payload = {
        sender: {
          name: this.senderName,
          email: this.senderEmail,
        },
        to: [
          {
            email: input.toEmail,
            name: input.toName,
          },
        ],
        subject: `Welcome to HireD - Account Created for ${input.companyName}`,
        htmlContent: this.generateWelcomeHtml(input),
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.warn(
          {
            statusCode: response.status,
            error: errorText,
            recipient: input.toEmail,
          },
          'Brevo email dispatch returned non-2xx response'
        );
        return {
          success: false,
          error: `Brevo API returned status ${response.status}: ${errorText}`,
        };
      }

      const responseData = (await response.json()) as { messageId?: string };
      logger.info(
        {
          messageId: responseData.messageId,
          recipient: input.toEmail,
          companyName: input.companyName,
        },
        'Brevo company welcome email dispatched successfully'
      );

      return {
        success: true,
        messageId: responseData.messageId,
      };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logger.warn(
        {
          err,
          recipient: input.toEmail,
        },
        'Brevo email dispatch failed due to network or client error'
      );
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}

export const brevoEmailService = new BrevoEmailService();
