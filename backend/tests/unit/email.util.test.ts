import { describe, expect, it, vi } from 'vitest';
import { EmailUtil } from '../../src/shared/utils/email.util.js';

describe('EmailUtil company welcome email', () => {
  it('uses the configured B2B portal login URL in the welcome email', async () => {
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

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        htmlContent: expect.stringContaining('href="https://b2b.example.com/login"'),
      })
    );
  });
});
