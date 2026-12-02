import { describe, expect, it } from 'vitest';
import {
  getIndianRegistrationValidationError,
  isValidPermanentIndianRegistration,
  normalizeIndianRegistrationNumber,
} from '../../src/shared/validation/vehicle-registration.util.js';

describe('Permanent Indian Vehicle Registration Validator', () => {
  it.each([
    'KL-32-F-4565',
    'KL-32-GH-3435',
    'DL-01-CAB-1234',
    'DL-1-C-1234',
    'DL-1C-AA-1234',
    'KL-7-F-4565',
    'KL-07-1234',
    'KA-01-M-9',
    'TG-09-AB-1234',
    'TS-09-AB-1234',
    'OD-02-AB-1234',
    '22-BH-1234-AA',
    '23-BH-4567-A',
    'DL-VA-AA-0001',
    'MH-VA-A-1934',
    '77-CD-1',
    '199-CC-123',
    '99-UN-45',
  ])('accepts valid permanent Indian plate format: %s', (plate) => {
    expect(isValidPermanentIndianRegistration(plate)).toBe(true);
    expect(getIndianRegistrationValidationError(plate)).toBeNull();
  });

  it('normalizes lowercase, spaces, and repeated hyphens', () => {
    expect(normalizeIndianRegistrationNumber('  kl 32  f 4565 ')).toBe('KL-32-F-4565');
    expect(normalizeIndianRegistrationNumber('dl--1c-aa-1234')).toBe('DL-1C-AA-1234');
  });

  it.each([
    '',
    'T-0326-KL-01-1234',
    'KL-01-TEMP-1234',
    'KL-01-TMP-1234',
    'KL-01-TC-01-1234',
    'XX-01-AB-1234',
    'KL-00-AB-1234',
    'KL-32-AB-0000',
    '20-BH-1234-AA',
    '22-BH-0000-AA',
    '0-CD-1',
    '77-CD-0',
  ])('rejects invalid, zero, or temporary registration plate: %s', (plate) => {
    expect(isValidPermanentIndianRegistration(plate)).toBe(false);
    expect(getIndianRegistrationValidationError(plate)).not.toBeNull();
  });
});
