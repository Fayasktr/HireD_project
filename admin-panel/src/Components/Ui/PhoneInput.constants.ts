import type { SelectOption } from './Select'

export interface CountryOption {
  code: string
  dialCode: string
  name: string
  flag: string
  minDigits: number
  maxDigits: number
  pattern: RegExp
  placeholder: string
  validationMessage: string
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  {
    code: 'IN',
    dialCode: '+91',
    name: 'India',
    flag: '🇮🇳',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[6-9]\d{9}$/,
    placeholder: '10-digit mobile (6-9...)',
    validationMessage: 'Phone number must be exactly 10 digits for India (+91) starting with 6-9.',
  },
  {
    code: 'AE',
    dialCode: '+971',
    name: 'United Arab Emirates',
    flag: '🇦🇪',
    minDigits: 8,
    maxDigits: 9,
    pattern: /^(?:5\d{8}|[234679]\d{7})$/,
    placeholder: '501234567',
    validationMessage: 'Enter a valid 8-9 digit UAE (+971) phone number.',
  },
  {
    code: 'SA',
    dialCode: '+966',
    name: 'Saudi Arabia',
    flag: '🇸🇦',
    minDigits: 8,
    maxDigits: 9,
    pattern: /^(?:5\d{8}|1\d{7,8})$/,
    placeholder: '512345678',
    validationMessage: 'Enter a valid 8-9 digit Saudi (+966) phone number.',
  },
  {
    code: 'US',
    dialCode: '+1',
    name: 'United States',
    flag: '🇺🇸',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[2-9]\d{2}[2-9]\d{6}$/,
    placeholder: '2025550143',
    validationMessage: 'Enter a valid 10-digit US (+1) phone number.',
  },
  {
    code: 'GB',
    dialCode: '+44',
    name: 'United Kingdom',
    flag: '🇬🇧',
    minDigits: 9,
    maxDigits: 10,
    pattern: /^(?:7\d{9}|[12358]\d{8,9})$/,
    placeholder: '7911123456',
    validationMessage: 'Enter a valid 9-10 digit UK (+44) phone number.',
  },
  {
    code: 'QA',
    dialCode: '+974',
    name: 'Qatar',
    flag: '🇶🇦',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[3567]\d{7}$/,
    placeholder: '33123456',
    validationMessage: 'Enter a valid 8-digit Qatar (+974) phone number.',
  },
  {
    code: 'OM',
    dialCode: '+968',
    name: 'Oman',
    flag: '🇴🇲',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[279]\d{7}$/,
    placeholder: '91234567',
    validationMessage: 'Enter a valid 8-digit Oman (+968) phone number.',
  },
  {
    code: 'KW',
    dialCode: '+965',
    name: 'Kuwait',
    flag: '🇰🇼',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[2569]\d{7}$/,
    placeholder: '50123456',
    validationMessage: 'Enter a valid 8-digit Kuwait (+965) phone number.',
  },
  {
    code: 'BH',
    dialCode: '+973',
    name: 'Bahrain',
    flag: '🇧🇭',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[136789]\d{7}$/,
    placeholder: '36123456',
    validationMessage: 'Enter a valid 8-digit Bahrain (+973) phone number.',
  },
  {
    code: 'SG',
    dialCode: '+65',
    name: 'Singapore',
    flag: '🇸🇬',
    minDigits: 8,
    maxDigits: 8,
    pattern: /^[689]\d{7}$/,
    placeholder: '91234567',
    validationMessage: 'Enter a valid 8-digit Singapore (+65) phone number.',
  },
  {
    code: 'AU',
    dialCode: '+61',
    name: 'Australia',
    flag: '🇦🇺',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^[23478]\d{8}$/,
    placeholder: '412345678',
    validationMessage: 'Enter a valid 9-digit Australia (+61) phone number.',
  },
  {
    code: 'DE',
    dialCode: '+49',
    name: 'Germany',
    flag: '🇩🇪',
    minDigits: 10,
    maxDigits: 11,
    pattern: /^[1-9]\d{9,10}$/,
    placeholder: '15123456789',
    validationMessage: 'Enter a valid 10-11 digit Germany (+49) phone number.',
  },
]

export const COUNTRY_SELECT_OPTIONS: SelectOption<string>[] = SUPPORTED_COUNTRIES.map((c) => ({
  value: c.dialCode,
  label: `${c.flag} ${c.dialCode}`,
  description: c.name,
}))

export function getCountryPhoneRule(countryCode = '+91'): CountryOption | undefined {
  const normalized = countryCode.startsWith('+') ? countryCode : `+${countryCode}`
  return SUPPORTED_COUNTRIES.find((c) => c.dialCode === normalized)
}

export function extractLocalPhoneDigits(rawValue: string, countryCode = '+91'): string {
  const trimmed = rawValue.trim()
  const normalizedCode = countryCode.startsWith('+') ? countryCode : `+${countryCode}`
  const codeDigits = normalizedCode.replace(/\D/g, '')
  let digits = trimmed.replace(/\D/g, '')

  // Strip country prefix only when input starts with an explicit +dialCode
  if (trimmed.startsWith('+') && codeDigits && digits.startsWith(codeDigits)) {
    digits = digits.slice(codeDigits.length)
  }

  return digits
}

/**
 * Validates a local phone number against the active country's numbering rules.
 * Returns null when valid, or a user-facing error message when invalid.
 */
export function validatePhoneForCountry(
  rawValue: string,
  countryCode = '+91',
  options: { required?: boolean } = {}
): string | null {
  const trimmed = rawValue.trim()
  if (!trimmed) {
    return options.required ? 'Phone number is required.' : null
  }

  const digits = extractLocalPhoneDigits(trimmed, countryCode)
  if (!digits) {
    return options.required ? 'Phone number is required.' : 'Please enter a valid phone number.'
  }

  const rule = getCountryPhoneRule(countryCode)
  if (!rule) {
    return /^\d{7,15}$/.test(digits) ? null : `Enter a valid phone number for ${countryCode}.`
  }

  if (digits.length < rule.minDigits || digits.length > rule.maxDigits || !rule.pattern.test(digits)) {
    return rule.validationMessage
  }

  return null
}

/**
 * Formats a phone number for clean presentation with country code.
 * Example: '9847112233' -> '+91 98471 12233'
 */
export function formatPhoneNumber(phone?: string | null, defaultCode = '+91'): string {
  if (!phone) return ''
  const trimmed = phone.trim()
  if (!trimmed) return ''

  if (trimmed.startsWith('+')) {
    return trimmed
  }

  const cleaned = trimmed.replace(/\D/g, '')
  if (cleaned.length === 10) {
    return `${defaultCode} ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`
  }

  return `${defaultCode} ${trimmed}`
}
