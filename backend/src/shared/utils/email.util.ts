/**
 * ==============================================================================
 * Shared Email Utility
 * File: src/shared/utils/email.util.ts (Full Dot Notation per agent.md)
 * Unified transactional email utility using Brevo REST API v3
 * Accessible across all backend modules for customer, driver, and company emails
 * ==============================================================================
 */

import { env } from '../../config/env.config.js';
import { logger } from './logger.util.js';

export interface SendEmailOptions {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  senderEmail?: string;
  senderName?: string;
  sensitive?: boolean;
}

export interface SendCompanyWelcomeEmailInput {
  toEmail: string;
  toName: string;
  companyName: string;
  password: string;
}

export interface SendCompanyPasswordResetEmailInput {
  toEmail: string;
  toName: string;
  companyName: string;
  resetUrl: string;
  expiresInMinutes?: number;
}

export interface SendOrderRejectionEmailInput {
  toEmail: string;
  toName: string;
  companyName: string;
  orderCode: string;
  rejectionReason: string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  statusCode?: number;
}

export interface IEmailService {
  sendEmail(options: SendEmailOptions): Promise<SendEmailResult>;
  sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult>;
  sendCompanyPasswordResetEmail(input: SendCompanyPasswordResetEmailInput): Promise<SendEmailResult>;
  sendOrderRejectionEmail(input: SendOrderRejectionEmailInput): Promise<SendEmailResult>;
}

export class EmailUtil implements IEmailService {
  private readonly apiUrl = 'https://api.brevo.com/v3/smtp/email';
  private readonly apiKey: string;
  private readonly defaultSenderEmail: string;
  private readonly defaultSenderName: string;

  constructor(
    apiKey: string = env.BREVO_API_KEY,
    defaultSenderEmail: string = env.BREVO_SENDER_EMAIL,
    defaultSenderName: string = env.BREVO_SENDER_NAME,
    private readonly companyPortalBaseUrl: string = env.FRONTEND_URL
  ) {
    this.apiKey = apiKey;
    this.defaultSenderEmail = defaultSenderEmail;
    this.defaultSenderName = defaultSenderName;
  }

  /**
   * Generates modern responsive HTML email for new corporate company partners
   */
  private generateWelcomeHtml(input: SendCompanyWelcomeEmailInput): string {
    const { companyName, toName, toEmail, password } = input;
    const companyPortalLoginUrl = `${this.companyPortalBaseUrl.replace(/\/$/, '')}/login`;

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
              <p style="margin: 6px 0 0; color: #bfdbfe; font-size: 14px;">HireD Partner Portal</p>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding: 32px 32px 24px 32px;">
              <h2 style="margin: 0 0 16px 0; color: #111827; font-size: 18px; font-weight: 600;">Welcome, ${toName}!</h2>
              <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                Your corporate fleet account for <strong>${companyName}</strong> has been created on the HireD platform.
              </p>

              <!-- Credentials Card -->
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 24px 0;">
                <h3 style="margin: 0 0 12px 0; color: #1e293b; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;">Account Credentials</h3>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size: 14px;">
                  <tr>
                    <td style="padding: 6px 0; color: #64748b; width: 120px;">Login Email:</td>
                    <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${toEmail}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #64748b;">Temporary Password:</td>
                    <td style="padding: 6px 0;">
                      <code style="display: inline-block; color: #0f172a; font-family: monospace; font-size: 15px; font-weight: 700; background-color: #f1f5f9; padding: 4px 10px; border: 1px solid #cbd5e1; border-radius: 4px; -webkit-user-select: all; user-select: all; cursor: pointer;">${password}</code>
                      <span style="display: inline-block; margin-left: 8px; color: #64748b; font-size: 12px; vertical-align: middle;">Click to select</span>
                    </td>
                  </tr>
                </table>
              </div>

              <!-- Security Notice -->
              <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 0 6px 6px 0; margin-bottom: 24px;">
                <p style="margin: 0; color: #92400e; font-size: 13px; line-height: 1.5;">
                  <strong>Important Security Notice:</strong> Please sign in to the HireD Partner Portal and change your temporary password immediately upon your first login.
                </p>
              </div>

              <!-- Button CTA -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                <tr>
                  <td align="center" style="border-radius: 6px; background-color: #2563eb;">
                    <a href="${companyPortalLoginUrl}" target="_blank" style="font-size: 15px; font-family: sans-serif; font-weight: 600; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; display: inline-block;">
                      HireD Partner Login &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 0 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
                If you have any questions or require dedicated fleet support, reply directly to this email or contact your assigned account manager.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 20px 32px; border-top: 1px solid #e5e7eb; text-align: center;">
              <p style="margin: 0; color: #9ca3af; font-size: 12px;">
                &copy; 2026 HireD Logistics Platform. All rights reserved.
              </p>
              <p style="margin: 4px 0 0 0; color: #9ca3af; font-size: 12px;">
                Automated Transactional Dispatch &bull; Please do not share credentials with unauthorized parties.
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
   * Sends a generic transactional email using Brevo REST API v3
   */
  public async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const {
      toEmail,
      toName,
      subject,
      htmlContent,
      textContent,
      senderEmail = this.defaultSenderEmail,
      senderName = this.defaultSenderName,
      sensitive = false,
    } = options;

    try {
      const payload = {
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: toEmail,
            name: toName || toEmail,
          },
        ],
        subject,
        htmlContent,
        ...(textContent ? { textContent } : {}),
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        ...(sensitive && { signal: AbortSignal.timeout(15_000) }),
      });

      if (!response.ok) {
        const errorText = sensitive ? '' : await response.text();
        logger.warn(
          sensitive ? { statusCode: response.status } : { statusCode: response.status, error: errorText, recipient: toEmail },
          'Brevo email dispatch returned non-2xx response'
        );
        return {
          success: false,
          error: sensitive ? `Brevo API returned status ${response.status}` : `Brevo API returned status ${response.status}: ${errorText}`,
          statusCode: response.status,
        };
      }

      const result = (await response.json()) as { messageId?: string };
      logger.info(
        sensitive ? { messageId: result.messageId } : { messageId: result.messageId, recipient: toEmail, subject },
        'Brevo email dispatched successfully'
      );

      return {
        success: true,
        messageId: result.messageId,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error(
        sensitive ? {} : { error: errorMessage, recipient: toEmail },
        'Unexpected error during Brevo email dispatch'
      );
      return {
        success: false,
        error: sensitive ? 'Email delivery request could not be confirmed' : errorMessage,
      };
    }
  }

  /**
   * Specialized helper to send company welcome credentials email
   */
  public async sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult> {
    const htmlContent = this.generateWelcomeHtml(input);
    const subject = 'Welcome to HireD - Your Partner Account Credentials';

    const result = await this.sendEmail({
      toEmail: input.toEmail,
      toName: input.toName,
      subject,
      htmlContent,
    });

    if (result.success) {
      logger.info(
        { messageId: result.messageId, recipient: input.toEmail, companyName: input.companyName },
        'Brevo company welcome email dispatched successfully'
      );
    }

    return result;
  }

  /**
   * Generates modern responsive HTML email for B2B password reset
   */
  private generatePasswordResetHtml(input: SendCompanyPasswordResetEmailInput): string {
    const expiry = input.expiresInMinutes ?? 15;
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Reset Your HireD Corporate Password</title>
</head>
<body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    <div style="background-color: #0f172a; padding: 24px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">HireD Partner Portal</h1>
      <p style="color: #94a3b8; margin: 4px 0 0 0; font-size: 14px;">Enterprise Freight & Logistics Management</p>
    </div>
    <div style="padding: 32px 24px;">
      <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Partner Password Reset Request</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        Hello <strong>${input.toName}</strong> (${input.companyName}),
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        We received a request to reset the password for your HireD Partner account. Click the button below to establish a new password:
      </p>
      <div style="text-align: center; margin: 32px 0;">
        <a href="${input.resetUrl}" target="_blank" style="background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 15px; display: inline-block; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">Reset Corporate Password</a>
      </div>
      <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 16px; margin: 24px 0;">
        <p style="margin: 0; font-size: 13px; color: #92400e; line-height: 1.5;">
          <strong>Security Notice:</strong> This link is valid for <strong>${expiry} minutes</strong> and can only be used once. If you did not initiate this request, please disregard this email or inform the HireD Security Desk immediately.
        </p>
      </div>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
        If the button above does not work, copy and paste the following URL into your browser:<br>
        <span style="color: #2563eb; word-break: break-all;">${input.resetUrl}</span>
      </p>
    </div>
    <div style="background-color: #f1f5f9; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">&copy; ${new Date().getFullYear()} HireD Logistics Network. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * Specialized helper to send company password reset email
   */
  public async sendCompanyPasswordResetEmail(
    input: SendCompanyPasswordResetEmailInput
  ): Promise<SendEmailResult> {
    const htmlContent = this.generatePasswordResetHtml(input);
    const subject = 'Reset Your HireD Partner Password';

    const result = await this.sendEmail({
      toEmail: input.toEmail,
      toName: input.toName,
      subject,
      htmlContent,
    });

    if (result.success) {
      logger.info(
        { messageId: result.messageId, recipient: input.toEmail, companyName: input.companyName },
        'Brevo company password reset email dispatched successfully'
      );
    }

    return result;
  }

  /**
   * Generates modern responsive HTML email notifying corporate partner of order rejection
   */
  private generateOrderRejectionHtml(input: SendOrderRejectionEmailInput): string {
    const { toName, companyName, orderCode, rejectionReason } = input;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Update: ${orderCode} Declined</title>
</head>
<body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    <div style="background-color: #0f172a; padding: 24px; text-align: left;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">HireD Logistics Platform</h1>
      <p style="color: #94a3b8; margin: 4px 0 0 0; font-size: 13px;">HireD Partner Portal &bull; Order Desk</p>
    </div>
    <div style="padding: 32px 24px;">
      <h2 style="color: #b91c1c; margin-top: 0; font-size: 20px;">Order Declined Notification</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        Hello <strong>${toName}</strong> (${companyName}),
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        We regret to inform you that your order with reference code <strong>${orderCode}</strong> could not be accommodated by our operations team and has been declined.
      </p>

      <!-- Reason Callout Card -->
      <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 0 6px 6px 0; padding: 16px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #991b1b;">
          Operations Decline Reason
        </p>
        <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #7f1d1d; white-space: pre-wrap;">
          ${rejectionReason}
        </p>
      </div>

      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        If you would like to revise the pickup schedule, route, or vehicle specifications, please submit a new order request via the HireD Partner Portal or contact our central dispatch desk.
      </p>

      <div style="text-align: center; margin: 28px 0;">
        <a href="https://portal.hiredlogistics.com/orders" target="_blank" style="background-color: #0f172a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">
          Open HireD Partner Portal &rarr;
        </a>
      </div>

      <p style="margin: 24px 0 0 0; color: #64748b; font-size: 13px; line-height: 1.5;">
        For urgent assistance regarding this order, please quote reference <strong>${orderCode}</strong> when contacting customer support.
      </p>
    </div>
    <div style="background-color: #f1f5f9; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
      <p style="margin: 0;">&copy; ${new Date().getFullYear()} HireD Logistics Network. All rights reserved.</p>
      <p style="margin: 4px 0 0 0; color: #94a3b8;">Automated Operational Notice &bull; Central Dispatch Management</p>
    </div>
  </div>
</body>
</html>`.trim();
  }

  /**
   * Specialized helper to send corporate order rejection email with mandatory explanation
   */
  public async sendOrderRejectionEmail(
    input: SendOrderRejectionEmailInput
  ): Promise<SendEmailResult> {
    const htmlContent = this.generateOrderRejectionHtml(input);
    const subject = `Order ${input.orderCode} Declined - HireD Logistics`;

    const result = await this.sendEmail({
      toEmail: input.toEmail,
      toName: input.toName,
      subject,
      htmlContent,
    });

    if (result.success) {
      logger.info(
        { messageId: result.messageId, recipient: input.toEmail, orderCode: input.orderCode },
        'Brevo order rejection email dispatched successfully'
      );
    }

    return result;
  }
}

// Global shared singleton instance
export const emailUtil = new EmailUtil();
export const brevoEmailService = emailUtil; // Backwards compatible alias

// Standalone functional exports
export const sendEmail = (options: SendEmailOptions) => emailUtil.sendEmail(options);
export const sendCompanyWelcomeEmail = (input: SendCompanyWelcomeEmailInput) =>
  emailUtil.sendCompanyWelcomeEmail(input);
export const sendCompanyPasswordResetEmail = (input: SendCompanyPasswordResetEmailInput) =>
  emailUtil.sendCompanyPasswordResetEmail(input);
export const sendOrderRejectionEmail = (input: SendOrderRejectionEmailInput) =>
  emailUtil.sendOrderRejectionEmail(input);
