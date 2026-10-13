/**
 * ==============================================================================
 * Email Service Domain Types & Contracts
 * File: email.types.ts (Full Dot Notation per agent.md)
 * Clean architecture abstraction for transactional email services
 * ==============================================================================
 */

export interface SendCompanyWelcomeEmailInput {
  toEmail: string;
  toName: string;
  companyName: string;
  password: string;
  driverSplitPercent?: number | string;
  companySplitPercent?: number | string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface IEmailService {
  sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult>;
}
