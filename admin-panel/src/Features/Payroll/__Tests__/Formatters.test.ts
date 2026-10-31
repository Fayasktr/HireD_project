import { describe, it, expect } from 'vitest'
import {
  formatCurrency,
  formatPeriod,
  formatPeriodHuman,
  formatTripCode,
  formatEarningsSource,
  formatExpenseType,
} from '../Utils/Formatters'

describe('Payroll Formatters', () => {
  describe('formatCurrency', () => {
    it('formats numbers and numeric strings to Indian Rupee currency format', () => {
      expect(formatCurrency(1020)).toBe('₹1,020.00')
      expect(formatCurrency('1000')).toBe('₹1,000.00')
      expect(formatCurrency(0)).toBe('₹0.00')
      expect(formatCurrency('')).toBe('₹0.00')
    })
  })

  describe('formatPeriod & formatPeriodHuman', () => {
    it('handles string period', () => {
      expect(formatPeriod('2026-10')).toBe('2026-10')
      expect(formatPeriodHuman('2026-10')).toBe('October 2026')
    })

    it('handles object period format { month: "2026-10", year: 2026 }', () => {
      const obj = { month: '2026-10', year: 2026 }
      expect(formatPeriod(obj)).toBe('2026-10')
      expect(formatPeriodHuman(obj)).toBe('October 2026')
    })

    it('handles { month: "10", year: 2026 } object format', () => {
      const obj = { month: '10', year: 2026 }
      expect(formatPeriod(obj)).toBe('2026-10')
      expect(formatPeriodHuman(obj)).toBe('October 2026')
    })

    it('handles empty or malformed periods gracefully', () => {
      expect(formatPeriod(null)).toBe('')
      expect(formatPeriodHuman(null)).toBe('')
      expect(formatPeriodHuman('invalid')).toBe('invalid')
    })
  })

  describe('formatTripCode', () => {
    it('returns custom tripCode if present', () => {
      expect(formatTripCode('uuid-1234', 'TRP-CUSTOM-01')).toBe('TRP-CUSTOM-01')
    })

    it('formats UUID into shortened trip badge', () => {
      expect(formatTripCode('ddc185e7-bff2-47d7-965c-dd327ea8149c')).toBe('#TRP-DDC185E7')
      expect(formatTripCode('short-id')).toBe('#TRP-SHORT-ID')
    })

    it('handles empty tripId', () => {
      expect(formatTripCode('')).toBe('TRP')
    })
  })

  describe('formatEarningsSource', () => {
    it('formats walletCreditAmount to human readable label', () => {
      expect(formatEarningsSource('walletCreditAmount')).toBe('Trip Fare')
      expect(formatEarningsSource('fixedShiftRate')).toBe('Shift Rate')
      expect(formatEarningsSource(undefined)).toBeNull()
    })
  })

  describe('formatExpenseType', () => {
    it('normalizes common expense enums to title case', () => {
      expect(formatExpenseType('TOLL')).toBe('Toll')
      expect(formatExpenseType('PARKING')).toBe('Parking')
      expect(formatExpenseType('FUEL')).toBe('Fuel')
      expect(formatExpenseType('PERMITS')).toBe('Permit')
    })

    it('falls back to description or default if type is omitted', () => {
      expect(formatExpenseType(undefined, 'Parking receipt')).toBe('Parking receipt')
      expect(formatExpenseType()).toBe('Expense')
    })
  })
})

