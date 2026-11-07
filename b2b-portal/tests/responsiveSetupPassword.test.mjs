import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Set Permanent Password Page Redesign & Compact Layout Verification', () => {
  const formPath = path.resolve(__dirname, '../src/components/SetupPasswordForm.tsx');

  test('removes verbose subtext ("Create a strong, permanent corporate password...") from card header', () => {
    const formCode = fs.readFileSync(formPath, 'utf8');
    assert.strictEqual(
      formCode.includes('Create a strong, permanent corporate password to activate your HireD company operations portal'),
      false,
      'Subtitle text must be removed'
    );
    const setupCardSection = formCode.slice(formCode.indexOf('setup-password-card'));
    assert.strictEqual(
      setupCardSection.includes('card-subtitle'),
      false,
      'card-subtitle element should not be rendered inside setup-password-card'
    );
    assert.strictEqual(formCode.includes('Set Permanent Password'), true, 'Card title must remain');
  });

  test('removes visual security requirements checklist box to save vertical space', () => {
    const formCode = fs.readFileSync(formPath, 'utf8');
    assert.strictEqual(formCode.includes('password-checklist-box'), false, 'password-checklist-box must be removed');
    assert.strictEqual(formCode.includes('Security Requirements:'), false, 'Checklist title must be removed');
    assert.strictEqual(formCode.includes('Different from temp password'), false, 'Checklist items must be removed');
    assert.strictEqual(formCode.includes('satisfied'), false, 'Satisfied count must be removed');
  });

  test('shortens temporary token expiration notice at the bottom', () => {
    const formCode = fs.readFileSync(formPath, 'utf8');
    assert.strictEqual(
      formCode.includes('Once activated, all subsequent logins use your permanent credentials'),
      false,
      'Lengthy redundant sentence should be removed'
    );
    assert.strictEqual(
      formCode.includes('Temporary setup token expires in 15 minutes.'),
      true,
      'Short notice should be rendered'
    );
  });

  test('renders compact visual progress bar for Step 2 of 2 at the top', () => {
    const formCode = fs.readFileSync(formPath, 'utf8');
    assert.strictEqual(formCode.includes('setup-step-progress-row'), true, 'Progress row must be rendered');
    assert.strictEqual(formCode.includes('setup-step-meter'), true, 'Visual step meter track must exist');
    assert.strictEqual(formCode.includes('setup-step-segment completed'), true, 'Step 1 completed segment must exist');
    assert.strictEqual(formCode.includes('setup-step-segment active'), true, 'Step 2 active segment must exist');
    assert.strictEqual(formCode.includes('Step 2 of 2'), true, 'Step 2 indicator text must exist');
  });

  test('PartnerActivationForm hides proceed button during auto-redirection and only shows fallback button after delay', () => {
    const loginFormPath = path.resolve(__dirname, '../src/components/PartnerActivationForm.tsx');
    const loginFormCode = fs.readFileSync(loginFormPath, 'utf8');

    // Button is conditionally gated by showFallbackCta
    assert.strictEqual(
      loginFormCode.includes('showFallbackCta'),
      true,
      'Button must be conditionally rendered only when showFallbackCta is true'
    );
    // While auto-redirecting (!showFallbackCta), shows spinner and Redirecting text
    assert.strictEqual(
      loginFormCode.includes('!showFallbackCta'),
      true,
      'Redirecting spinner should be visible while auto-redirecting'
    );
    assert.strictEqual(
      loginFormCode.includes('<span>Redirecting...</span>'),
      true,
      'Redirecting indicator text must be rendered'
    );
  });
});
