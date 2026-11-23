import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '../../src/shared/errors/app.error.js';
import { resolveRegionScope } from '../../src/shared/utils/region-scope.util.js';

describe('resolveRegionScope', () => {
  const regA = '11111111-1111-4111-8111-111111111111';
  const regB = '22222222-2222-4222-8222-222222222222';

  it('allows SUPER_ADMIN across all regions or a specific requested region', () => {
    expect(resolveRegionScope({ role: 'SUPER_ADMIN', regionIds: [] })).toEqual({
      regionIds: undefined,
      empty: false,
    });
    expect(resolveRegionScope({ role: 'SUPER_ADMIN', regionIds: [] }, regA)).toEqual({
      regionIds: [regA],
      empty: false,
    });
  });

  it('returns assigned regions for non-super-admin when no regionId is requested', () => {
    expect(resolveRegionScope({ role: 'ADMIN', regionIds: [regA] })).toEqual({
      regionIds: [regA],
      empty: false,
    });
  });

  it('returns empty=true for non-super-admin with no assigned regions', () => {
    expect(resolveRegionScope({ role: 'HR', regionIds: [] })).toEqual({
      regionIds: [],
      empty: true,
    });
  });

  it('narrows to requested region when inside assigned regions', () => {
    expect(resolveRegionScope({ role: 'ADMIN', regionIds: [regA, regB] }, regB)).toEqual({
      regionIds: [regB],
      empty: false,
    });
  });

  it('throws ForbiddenError when non-super-admin requests an unassigned region', () => {
    expect(() => resolveRegionScope({ role: 'ADMIN', regionIds: [regA] }, regB)).toThrow(
      ForbiddenError
    );
  });
});
