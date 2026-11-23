import { describe, it, expect, vi, beforeEach } from 'vitest'
import { companyApi } from '../CompanyApi'
import { httpClient } from '@/Lib/Http/Client'
import { COMPANY_ENDPOINTS } from '../Endpoints'

describe('CompanyApi Unit Tests (Enterprise B2B Client)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('updateCompany', () => {
    it('sends strictly mapped payload to PATCH /api/v1/admin/companies/:id and omits extraneous fields', async () => {
      const mockPatch = vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
        data: {
          status: 'success',
          data: {
            company: {
              id: 'comp-101',
              companyName: 'Zenith Retail Ltd',
              contactPerson: 'Suresh Menon',
              contactEmail: 'suresh@zenith.com',
              contactPhone: '9847123456',
              address: 'MG Road, Kochi, Kerala',
              notes: 'Priority account',
              isActive: true,
              driverSplitPercent: 70,
              companySplitPercent: 30,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-10-30T00:00:00.000Z',
            },
          },
        },
      } as never)

      const result = await companyApi.updateCompany('comp-101', {
        name: 'Zenith Retail Ltd',
        billingAddress: 'MG Road, Kochi, Kerala',
        spocName: 'Suresh Menon',
        spocEmail: 'suresh@zenith.com',
        spocPhone: '9847123456',
        notes: 'Priority account',
        gstin: '32ABCDE1234F1Z5',
        auditReason: 'Corporate name alignment resolution 42',
      })

      expect(mockPatch).toHaveBeenCalledTimes(1)
      expect(mockPatch).toHaveBeenCalledWith(
        COMPANY_ENDPOINTS.COMPANY('comp-101'),
        {
          companyName: 'Zenith Retail Ltd',
          contactPerson: 'Suresh Menon',
          contactPhone: '9847123456',
          address: 'MG Road, Kochi, Kerala',
          notes: 'Priority account',
        }
      )

      // Verified normalized company domain object
      expect(result.id).toBe('comp-101')
      expect(result.name).toBe('Zenith Retail Ltd')
      expect(result.companyName).toBe('Zenith Retail Ltd')
      expect(result.contactPerson).toBe('Suresh Menon')
      expect(result.address).toBe('MG Road, Kochi, Kerala')
    })

    it('propagates API errors without attempting non-existent PUT fallbacks', async () => {
      const mockPatch = vi.spyOn(httpClient, 'patch').mockRejectedValueOnce({
        response: {
          status: 409,
          data: {
            status: 'error',
            code: 'DUPLICATE_COMPANY_NAME',
            message: 'A company with this name already exists.',
          },
        },
      })
      const mockPut = vi.spyOn(httpClient, 'put')

      await expect(
        companyApi.updateCompany('comp-101', {
          name: 'Existing Company Ltd',
          billingAddress: 'Kakkanad, Kochi',
          spocName: 'Rahul Varma',
          spocPhone: '9847000000',
        })
      ).rejects.toThrow()

      expect(mockPatch).toHaveBeenCalledTimes(1)
      expect(mockPut).not.toHaveBeenCalled()
    })
  })

  describe('scheduleCommissionUpdate', () => {
    it('sends commission split payload to PATCH /api/v1/admin/companies/:id/splits', async () => {
      const mockPatch = vi.spyOn(httpClient, 'patch').mockResolvedValueOnce({
        data: {
          status: 'success',
          data: {
            company: {
              id: 'comp-101',
              companyName: 'Zenith Retail Ltd',
              contactPerson: 'Suresh Menon',
              contactEmail: 'suresh@zenith.com',
              contactPhone: '9847123456',
              address: 'MG Road, Kochi, Kerala',
              driverSplitPercent: 80,
              companySplitPercent: 20,
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          },
        },
      } as never)

      const result = await companyApi.scheduleCommissionUpdate('comp-101', {
        driverSharePct: 80,
        hiredSharePct: 20,
        effectiveFrom: '2026-11-01T00:00:00.000Z',
        rationale: 'Quarterly fleet partner rate review',
      })

      expect(mockPatch).toHaveBeenCalledWith(
        COMPANY_ENDPOINTS.SPLITS('comp-101'),
        {
          driverSplitPercent: 80,
          companySplitPercent: 20,
          driverSharePct: 80,
          hiredSharePct: 20,
          effectiveFrom: '2026-11-01T00:00:00.000Z',
          rationale: 'Quarterly fleet partner rate review',
        }
      )
      expect(result.driverSplitPercent).toBe(80)
      expect(result.companySplitPercent).toBe(20)
    })
  })
})
