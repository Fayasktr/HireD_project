import { describe, expect, it } from 'vitest';
import {
  ALL_STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  hasPriceVisibility,
  isStaffRole,
} from '../../src/shared/constants/staff-roles.js';

describe('staff-roles constants and helpers', () => {
  it('defines all 6 Phase 2 staff roles and 5 manageable staff roles', () => {
    expect(ALL_STAFF_ROLES).toEqual([
      'SUPER_ADMIN',
      'ADMIN',
      'OPERATIONS_EXECUTIVE',
      'HR',
      'ACCOUNTS',
      'LEAD_HEAD',
    ]);
    expect(MANAGEABLE_STAFF_ROLES).toEqual([
      'ADMIN',
      'OPERATIONS_EXECUTIVE',
      'HR',
      'ACCOUNTS',
      'LEAD_HEAD',
    ]);
  });

  it('validates staff roles accurately', () => {
    for (const role of ALL_STAFF_ROLES) {
      expect(isStaffRole(role)).toBe(true);
    }
    expect(isStaffRole('DRIVER')).toBe(false);
    expect(isStaffRole('COMPANY_ADMIN')).toBe(false);
    expect(isStaffRole('DISPATCHER')).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
  });

  it('computes trip-level price visibility per Phase 2 PRD', () => {
    expect(hasPriceVisibility({ role: 'SUPER_ADMIN' })).toBe(true);
    expect(hasPriceVisibility({ role: 'ADMIN' })).toBe(true);
    expect(hasPriceVisibility({ role: 'LEAD_HEAD' })).toBe(true);
    expect(hasPriceVisibility({ role: 'ACCOUNTS' })).toBe(true);
    expect(hasPriceVisibility({ role: 'OPERATIONS_EXECUTIVE', canViewPrices: false })).toBe(false);
    expect(hasPriceVisibility({ role: 'OPERATIONS_EXECUTIVE', canViewPrices: true })).toBe(true);
    expect(hasPriceVisibility({ role: 'HR', canViewPrices: true })).toBe(false);
    expect(hasPriceVisibility({ role: 'DRIVER' })).toBe(false);
  });
});
