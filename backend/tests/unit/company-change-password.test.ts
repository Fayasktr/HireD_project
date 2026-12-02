import { describe, expect, it, vi } from 'vitest';
import { CompanyAuthService } from '../../src/modules/company-auth/services/company-auth.service.js';
import { changePasswordSchema } from '../../src/modules/company-auth/validations/company-auth.validation.js';

describe('company change password', () => {
  it('requires a valid password and matching confirmation', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'ValidPassword@123', confirmPassword: 'other' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'short', confirmPassword: 'short' }).success).toBe(false);
  });
  it('checks the current password and atomically replaces the expected hash', async () => {
    const repo = { findCompanyById: vi.fn().mockResolvedValue({ isActive: true, passwordHash: 'old-hash' }), changePassword: vi.fn().mockResolvedValue(true) };
    const hasher = { verify: vi.fn(async (_hash: string, value: string) => value === 'old-password'), hash: vi.fn().mockResolvedValue('new-hash') };
    const service = new CompanyAuthService(repo as never, {} as never, {} as never, hasher, {} as never);
    await expect(service.changePassword('company', { currentPassword: 'wrong', newPassword: 'ValidPassword@123', confirmPassword: 'ValidPassword@123' })).rejects.toThrow();
    expect(repo.changePassword).not.toHaveBeenCalled();
    await service.changePassword('company', { currentPassword: 'old-password', newPassword: 'ValidPassword@123', confirmPassword: 'ValidPassword@123' });
    expect(repo.changePassword).toHaveBeenCalledWith('company', 'old-hash', 'new-hash');
  });
});
