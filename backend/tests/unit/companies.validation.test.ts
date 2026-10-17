/**
 * ==============================================================================
 * Unit Tests: Companies Validation Schema
 * File: backend/tests/unit/companies.validation.test.ts
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import {
  createCompanySchema,
  updateCompanyStatusSchema,
  updateCompanyDetailsSchema,
  updateCompanySplitsSchema,
  companyIdParamSchema,
  listCompaniesQuerySchema,
} from '../../src/modules/admin-company-management/index.js';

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

describe('updateCompanyStatusSchema Validation Tests', () => {
  it('passes validation for valid boolean toggle (true) with reason', () => {
    const result = updateCompanyStatusSchema.safeParse({
      isActive: true,
      reason: 'Contract renewed',
    });
    expect(result.success).toBe(true);
  });

  it('passes validation for valid boolean toggle (false) without reason', () => {
    const result = updateCompanyStatusSchema.safeParse({
      isActive: false,
    });
    expect(result.success).toBe(true);
  });

  it('fails validation when isActive is missing', () => {
    const result = updateCompanyStatusSchema.safeParse({
      reason: 'No status flag provided',
    });
    expect(result.success).toBe(false);
  });

  it('fails validation for invalid non-boolean isActive types (string or number)', () => {
    const stringResult = updateCompanyStatusSchema.safeParse({
      isActive: 'true',
    });
    expect(stringResult.success).toBe(false);

    const numberResult = updateCompanyStatusSchema.safeParse({
      isActive: 1,
    });
    expect(numberResult.success).toBe(false);
  });

  it('fails validation when unexpected extra properties are present (strict schema)', () => {
    const result = updateCompanyStatusSchema.safeParse({
      isActive: true,
      extraField: 'unauthorized',
    });
    expect(result.success).toBe(false);
  });
});

describe('updateCompanyDetailsSchema Validation Tests', () => {
  it('passes validation for single-field partial updates', () => {
    const nameOnly = updateCompanyDetailsSchema.safeParse({
      companyName: 'New Brand Express',
    });
    expect(nameOnly.success).toBe(true);

    const notesOnly = updateCompanyDetailsSchema.safeParse({
      notes: 'Enterprise account notes',
    });
    expect(notesOnly.success).toBe(true);

    const nullNotes = updateCompanyDetailsSchema.safeParse({
      notes: null,
    });
    expect(nullNotes.success).toBe(true);
  });

  it('passes validation for comprehensive multi-field profile update', () => {
    const result = updateCompanyDetailsSchema.safeParse({
      companyName: 'Kerala Logistics Co',
      contactPerson: 'Harish Nair',
      contactPhone: '+919876543299',
      address: 'Harbor Road, Willingdon Island, Kochi',
      notes: 'Priority contract',
    });
    expect(result.success).toBe(true);
  });

  it('fails validation when payload is empty or has all undefined values', () => {
    const emptyResult = updateCompanyDetailsSchema.safeParse({});
    expect(emptyResult.success).toBe(false);
    if (!emptyResult.success) {
      expect(emptyResult.error.issues[0].message).toContain('At least one field must be provided');
    }

    const undefinedResult = updateCompanyDetailsSchema.safeParse({
      companyName: undefined,
    });
    expect(undefinedResult.success).toBe(false);
  });

  it('fails validation when string fields do not satisfy min lengths', () => {
    const shortName = updateCompanyDetailsSchema.safeParse({
      companyName: 'X',
    });
    expect(shortName.success).toBe(false);

    const shortPhone = updateCompanyDetailsSchema.safeParse({
      contactPhone: '123',
    });
    expect(shortPhone.success).toBe(false);
  });

  it('fails validation when unexpected properties are included (strict schema)', () => {
    const result = updateCompanyDetailsSchema.safeParse({
      companyName: 'Valid Name',
      isAdmin: true,
    });
    expect(result.success).toBe(false);
  });
});

describe('updateCompanySplitsSchema Validation Tests', () => {
  it('passes validation when splits sum exactly to 100.00%', () => {
    const result = updateCompanySplitsSchema.safeParse({
      driverSplitPercent: 85,
      companySplitPercent: 15,
    });
    expect(result.success).toBe(true);
  });

  it('passes validation for decimal splits summing to 100.00%', () => {
    const result = updateCompanySplitsSchema.safeParse({
      driverSplitPercent: 68.75,
      companySplitPercent: 31.25,
    });
    expect(result.success).toBe(true);
  });

  it('fails validation when split sum is less than or greater than 100.00%', () => {
    const under = updateCompanySplitsSchema.safeParse({
      driverSplitPercent: 60,
      companySplitPercent: 30,
    });
    expect(under.success).toBe(false);
    if (!under.success) {
      expect(under.error.issues[0].message).toContain('must equal 100.00');
    }

    const over = updateCompanySplitsSchema.safeParse({
      driverSplitPercent: 70,
      companySplitPercent: 40,
    });
    expect(over.success).toBe(false);
  });

  it('fails validation for negative split percentage', () => {
    const result = updateCompanySplitsSchema.safeParse({
      driverSplitPercent: -5,
      companySplitPercent: 105,
    });
    expect(result.success).toBe(false);
  });
});

describe('companyIdParamSchema Validation Tests', () => {
  it('passes validation for a valid UUID v4', () => {
    const result = companyIdParamSchema.safeParse({
      id: 'a1b2c3d4-e5f6-4a1b-8c2d-123456789abc',
    });
    expect(result.success).toBe(true);
  });

  it('fails validation for non-UUID strings', () => {
    const result = companyIdParamSchema.safeParse({
      id: 'not-a-valid-uuid',
    });
    expect(result.success).toBe(false);
  });
});

describe('listCompaniesQuerySchema Validation Tests', () => {
  it('applies default page and limit values when omitted', () => {
    const result = listCompaniesQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(10);
    }
  });

  it('correctly transforms string "true" and "false" to boolean for isActive filter', () => {
    const trueResult = listCompaniesQuerySchema.safeParse({ isActive: 'true' });
    expect(trueResult.success).toBe(true);
    if (trueResult.success) {
      expect(trueResult.data.isActive).toBe(true);
    }

    const falseResult = listCompaniesQuerySchema.safeParse({ isActive: 'false' });
    expect(falseResult.success).toBe(true);
    if (falseResult.success) {
      expect(falseResult.data.isActive).toBe(false);
    }
  });

  it('fails validation for invalid isActive string value', () => {
    const result = listCompaniesQuerySchema.safeParse({ isActive: 'not-a-boolean' });
    expect(result.success).toBe(false);
  });
});

