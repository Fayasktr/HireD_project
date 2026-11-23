import type { SelectOption } from './Select'

export interface CountryOption {
  code: string
  dialCode: string
  name: string
  flag: string
}

export const SUPPORTED_COUNTRIES: CountryOption[] = [
  { code: 'IN', dialCode: '+91', name: 'India', flag: '🇮🇳' },
  { code: 'AE', dialCode: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'SA', dialCode: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'US', dialCode: '+1', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', dialCode: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'QA', dialCode: '+974', name: 'Qatar', flag: '🇶🇦' },
  { code: 'OM', dialCode: '+968', name: 'Oman', flag: '🇴🇲' },
  { code: 'KW', dialCode: '+965', name: 'Kuwait', flag: '🇰🇼' },
  { code: 'BH', dialCode: '+973', name: 'Bahrain', flag: '🇧🇭' },
  { code: 'SG', dialCode: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: 'AU', dialCode: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: 'DE', dialCode: '+49', name: 'Germany', flag: '🇩🇪' },
]

export const COUNTRY_SELECT_OPTIONS: SelectOption<string>[] = SUPPORTED_COUNTRIES.map((c) => ({
  value: c.dialCode,
  label: `${c.flag} ${c.dialCode}`,
  description: c.name,
}))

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
