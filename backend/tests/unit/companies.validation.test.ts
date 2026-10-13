/**
 * ==============================================================================
 * Unit Tests: Companies Validation Schema
 * File: backend/tests/unit/companies.validation.test.ts
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import { createCompanySchema } from '../../src/modules/companies/index.js';

describe('createCompanySchema Validation Tests', () => {
  const validData = {
    companyName: 'Express Fleet Solutions',
    contactPerson: 'Alex Mercer',
    contactEmail: 'alex@expressfleet.com',
    contactPhone: '+919876543210',
    address: 'Infopark Phase 2, Kakkanad, Kochi',
    notes: 'Premium partner',
    driverSplitPercent: 75,
    companySplitPercent: 25,
  };

  it('passes validation for valid input summing to 100%', () => {
    const result = createCompanySchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('passes validation with decimal split percents summing to 100.00%', () => {
    const result = createCompanySchema.safeParse({
      ...validData,
      driverSplitPercent: 72.5,
      companySplitPercent: 27.5,
    });
    expect(result.success).toBe(true);
  });

  it('passes validation for boundary split extremes (0% driver / 100% company and 100% driver / 0% company)', () => {
    const zeroDriver = createCompanySchema.safeParse({
      ...validData,
      driverSplitPercent: 0,
      companySplitPercent: 100,
    });
    expect(zeroDriver.success).toBe(true);

    const fullDriver = createCompanySchema.safeParse({
      ...validData,
      driverSplitPercent: 100,
      companySplitPercent: 0,
    });
    expect(fullDriver.success).toBe(true);
  });

  it('fails validation when split percents do not sum to 100.00%', () => {
    const result = createCompanySchema.safeParse({
      ...validData,
      driverSplitPercent: 60,
      companySplitPercent: 30, // 90%
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('companySplitPercent'));
      expect(issue).toBeDefined();
      expect(issue?.message).toContain('must equal 100.00');
    }
  });

  it('fails validation for invalid contact email format', () => {
    const result = createCompanySchema.safeParse({
      ...validData,
      contactEmail: 'invalid-email-address',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('contactEmail'))).toBe(true);
    }
  });

  it('fails validation for companyName under 2 characters', () => {
    const result = createCompanySchema.safeParse({
      ...validData,
      companyName: 'A',
    });
    expect(result.success).toBe(false);
  });

  it('fails validation for negative split percent', () => {
    const result = createCompanySchema.safeParse({
      ...validData,
      driverSplitPercent: -10,
      companySplitPercent: 110,
    });
    expect(result.success).toBe(false);
  });
});
