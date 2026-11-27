import { describe, expect, it, vi } from 'vitest';
import { EmailUtil } from '../../src/shared/utils/email.util.js';

describe('EmailUtil company emails', () => {
  it('uses the configured portal login URL, HireD Partner branding, and omits revenue split in the welcome email', async () => {
    const emailUtil = new EmailUtil(
      'test-api-key',
      'sender@example.com',
      'HireD Operations Desk',
      'https://b2b.example.com/'
    );
    const sendEmail = vi.spyOn(emailUtil, 'sendEmail').mockResolvedValue({ success: true });

    await emailUtil.sendCompanyWelcomeEmail({
      toEmail: 'contact@example.com',
      toName: 'Jane Doe',
      companyName: 'Acme Fleet',
      password: 'AcmeFleet@1234',
    });

    expect(sendEmail).toHaveBeenCalledOnce();
    const sent = sendEmail.mock.calls[0][0];
    expect(sent.subject).toBe('Welcome to HireD - Your Partner Account Credentials');
    expect(sent.htmlContent).toContain('href="https://b2b.example.com/login"');
    expect(sent.htmlContent).toContain('HireD Partner Portal');
    expect(sent.htmlContent).toContain('HireD Partner Login');
    expect(sent.htmlContent).toContain('user-select: all');
    expect(sent.htmlContent).toContain('Click to select');
    expect(sent.htmlContent).not.toContain('Agreed Revenue Split');
    expect(sent.htmlContent).not.toContain('B2B');
  });

  it('uses HireD Partner Portal branding in password reset and order rejection emails', async () => {
    const emailUtil = new EmailUtil('test-api-key', 'sender@example.com', 'HireD Operations Desk');
    const sendEmail = vi.spyOn(emailUtil, 'sendEmail').mockResolvedValue({ success: true });

    await emailUtil.sendCompanyPasswordResetEmail({
      toEmail: 'contact@example.com',
      toName: 'Jane Doe',
      companyName: 'Acme Fleet',
      resetUrl: 'https://partner.example.com/reset-password?token=abc',
    });

    await emailUtil.sendOrderRejectionEmail({
      toEmail: 'contact@example.com',
      toName: 'Jane Doe',
      companyName: 'Acme Fleet',
      orderCode: 'ORD-123',
      rejectionReason: 'No driver available',
    });

    expect(sendEmail).toHaveBeenCalledTimes(2);
    const resetCall = sendEmail.mock.calls[0][0];
    expect(resetCall.subject).toBe('Reset Your HireD Partner Password');
    expect(resetCall.htmlContent).toContain('HireD Partner Portal');
    expect(resetCall.htmlContent).not.toContain('B2B');

    const rejectCall = sendEmail.mock.calls[1][0];
    expect(rejectCall.htmlContent).toContain('HireD Partner Portal');
    expect(rejectCall.htmlContent).not.toContain('B2B');
  });
});
