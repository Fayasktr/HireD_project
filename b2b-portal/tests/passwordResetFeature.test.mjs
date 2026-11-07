import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const portalRoot = path.resolve(__dirname, '..');

test('B2B Portal Password Reset Feature & Topbar User Menu Verification', async (t) => {
  await t.test('1. TopbarUserMenu has removed Enterprise SLA Active text and badge', () => {
    const topbarPath = path.join(portalRoot, 'src/components/dashboard/TopbarUserMenu.tsx');
    const content = fs.readFileSync(topbarPath, 'utf8');

    assert.strictEqual(
      content.includes('Enterprise SLA Active'),
      false,
      'Enterprise SLA Active text must be removed from TopbarUserMenu'
    );
  });

  await t.test('2. TopbarUserMenu replaces Company Operations with Password Reset and opens modal', () => {
    const topbarPath = path.join(portalRoot, 'src/components/dashboard/TopbarUserMenu.tsx');
    const content = fs.readFileSync(topbarPath, 'utf8');

    assert.strictEqual(
      content.includes('Company Operations'),
      false,
      'Company Operations item should be replaced'
    );
    assert.strictEqual(
      content.includes('Password Reset'),
      true,
      'TopbarUserMenu must include Password Reset menu item'
    );
    assert.strictEqual(
      content.includes('PasswordResetModal'),
      true,
      'TopbarUserMenu must mount PasswordResetModal'
    );
    assert.strictEqual(
      content.includes('setShowPasswordResetModal(true)'),
      true,
      'Clicking Password Reset must trigger setShowPasswordResetModal(true)'
    );
  });

  await t.test('3. API Endpoints configuration registers CHANGE_PASSWORD endpoint', () => {
    const apiPath = path.join(portalRoot, 'src/constants/apiEndpoints.ts');
    const content = fs.readFileSync(apiPath, 'utf8');

    assert.strictEqual(
      content.includes('CHANGE_PASSWORD: `${API_BASE_URL}/api/v1/company/auth/change-password`'),
      true,
      'API_ENDPOINTS.AUTH must define CHANGE_PASSWORD endpoint'
    );
  });

  await t.test('4. authService.ts implements changePasswordCompanyApi with Bearer token & error handling', () => {
    const authServicePath = path.join(portalRoot, 'src/services/authService.ts');
    const content = fs.readFileSync(authServicePath, 'utf8');

    assert.strictEqual(
      content.includes('export async function changePasswordCompanyApi'),
      true,
      'authService.ts must export changePasswordCompanyApi'
    );
    assert.strictEqual(
      content.includes('API_ENDPOINTS.AUTH.CHANGE_PASSWORD'),
      true,
      'changePasswordCompanyApi must call API_ENDPOINTS.AUTH.CHANGE_PASSWORD'
    );
    assert.strictEqual(
      content.includes('tokenStorage.getAccessToken()'),
      true,
      'changePasswordCompanyApi must retrieve token from tokenStorage'
    );
    assert.strictEqual(
      content.includes('currentPassword'),
      true,
      'changePasswordCompanyApi must send currentPassword'
    );
    assert.strictEqual(
      content.includes('newPassword'),
      true,
      'changePasswordCompanyApi must send newPassword'
    );
  });

  await t.test('5. PasswordResetModal component validates inputs, handles toasts, and shows success modal', () => {
    const modalPath = path.join(portalRoot, 'src/components/dashboard/PasswordResetModal.tsx');
    assert.strictEqual(fs.existsSync(modalPath), true, 'PasswordResetModal.tsx must exist');

    const content = fs.readFileSync(modalPath, 'utf8');

    // Validation rules
    assert.strictEqual(content.includes('newPassword.length >= 10'), true, 'Must enforce min 10 characters');
    assert.strictEqual(content.includes('/[A-Z]/.test(newPassword)'), true, 'Must enforce uppercase check');
    assert.strictEqual(content.includes('/[a-z]/.test(newPassword)'), true, 'Must enforce lowercase check');
    assert.strictEqual(content.includes('/[0-9]/.test(newPassword)'), true, 'Must enforce digit check');
    assert.strictEqual(content.includes('/[^A-Za-z0-9]/.test(newPassword)'), true, 'Must enforce special character check');
    assert.strictEqual(content.includes('newPassword === confirmPassword'), true, 'Must verify confirm password match');
    assert.strictEqual(content.includes('newPassword !== currentPassword'), true, 'Must enforce different from current password');

    // Error & Toast handling
    assert.strictEqual(content.includes('toast.error'), true, 'Must invoke toast.error on failure');
    assert.strictEqual(content.includes('toast.success'), true, 'Must invoke toast.success on success');

    // Success Modal State
    assert.strictEqual(content.includes('Password Changed Successfully'), true, 'Must include success modal title');
    assert.strictEqual(content.includes('isSuccess'), true, 'Must manage isSuccess state');
  });
});

