import { resolveCompanyName, DEFAULT_COMPANY_NAME } from './companyName';

/**
 * Company Name Resolution Acceptance Test Suite (Phase 3)
 * Validates all required acceptance criteria:
 * 1. "Venkitesh Logistics" -> "Venkitesh Logistics"
 * 2. "ABC Technologies" -> "ABC Technologies" (only if returned by API)
 * 3. "  Example Company  " -> "Example Company" (trimmed)
 * 4. "" -> "HireD Partner"
 * 5. "   " -> "HireD Partner"
 * 6. null -> "HireD Partner"
 * 7. undefined (missing) -> "HireD Partner"
 */
export interface TestCase {
  label: string;
  input: string | null | undefined;
  expected: string;
}

export const COMPANY_NAME_TEST_CASES: TestCase[] = [
  {
    label: 'Case 1: Actual backend response',
    input: 'Venkitesh Logistics',
    expected: 'Venkitesh Logistics',
  },
  {
    label: 'Case 2: Name returned by actual API',
    input: 'ABC Technologies',
    expected: 'ABC Technologies',
  },
  {
    label: 'Case 3: Trims surrounding whitespace',
    input: '  Example Company  ',
    expected: 'Example Company',
  },
  {
    label: 'Case 4: Empty string falls back to default',
    input: '',
    expected: DEFAULT_COMPANY_NAME,
  },
  {
    label: 'Case 5: Whitespace-only string falls back to default',
    input: '   ',
    expected: DEFAULT_COMPANY_NAME,
  },
  {
    label: 'Case 6: Null falls back to default',
    input: null,
    expected: DEFAULT_COMPANY_NAME,
  },
  {
    label: 'Case 7: Missing (undefined) falls back to default',
    input: undefined,
    expected: DEFAULT_COMPANY_NAME,
  },
];

export function runCompanyNameTests(): { passed: boolean; total: number; passedCount: number } {
  let passedCount = 0;
  for (const testCase of COMPANY_NAME_TEST_CASES) {
    const actual = resolveCompanyName(testCase.input);
    if (actual !== testCase.expected) {
      throw new Error(
        `[Test Failed] ${testCase.label}: Expected "${testCase.expected}" but received "${actual}"`
      );
    }
    passedCount++;
  }
  return { passed: true, total: COMPANY_NAME_TEST_CASES.length, passedCount };
}

// Self-executing validation on load
runCompanyNameTests();
