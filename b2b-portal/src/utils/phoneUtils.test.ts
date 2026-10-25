import { normalizePhoneNumber, isValidPhoneNumber, maskPhoneNumber } from './phoneUtils';

function runTests() {
  console.log('Running phoneUtils tests...');

  // Test 1: Standard international number with spaces
  const res1 = normalizePhoneNumber('+91 98450 12345');
  if (res1 !== '+919845012345') throw new Error(`Test 1 Failed: got ${res1}`);

  // Test 2: Standard US number with parentheses and hyphens
  const res2 = normalizePhoneNumber('+1 (555) 234-5678');
  if (res2 !== '+15552345678') throw new Error(`Test 2 Failed: got ${res2}`);

  // Test 3: Domestic number without plus
  const res3 = normalizePhoneNumber('080-2345678');
  if (res3 !== '0802345678') throw new Error(`Test 3 Failed: got ${res3}`);

  // Test 4: Null and undefined
  if (normalizePhoneNumber(null) !== null) throw new Error('Test 4 Failed: null check');
  if (normalizePhoneNumber(undefined) !== null) throw new Error('Test 4 Failed: undefined check');
  if (normalizePhoneNumber('') !== null) throw new Error('Test 4 Failed: empty string check');
  if (normalizePhoneNumber('   ') !== null) throw new Error('Test 4 Failed: whitespace string check');

  // Test 5: Too short (invalid)
  if (normalizePhoneNumber('12345') !== null) throw new Error('Test 5 Failed: short number should be null');

  // Test 6: Letters or injection attack
  if (normalizePhoneNumber('call me now!') !== null) throw new Error('Test 6 Failed: alpha characters should be null');
  if (normalizePhoneNumber('javascript:alert(1)') !== null) throw new Error('Test 6 Failed: injection string should be null');

  // Test 7: isValidPhoneNumber
  if (!isValidPhoneNumber('+91 98450 12345')) throw new Error('Test 7 Failed: should be true');
  if (isValidPhoneNumber('abc123')) throw new Error('Test 7 Failed: should be false');

  // Test 8: maskPhoneNumber
  const masked = maskPhoneNumber('+91 98450 12345');
  if (!masked.includes('••••')) throw new Error(`Test 8 Failed: got ${masked}`);

  console.log('✅ All phoneUtils tests passed successfully!');
}

runTests();
