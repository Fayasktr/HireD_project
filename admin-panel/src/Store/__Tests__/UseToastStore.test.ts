import { describe, it, expect } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { extractErrorMessage } from '@/Store/UseToastStore'
import { approvalsApi } from '@/Features/Approvals/Api/ApprovalsApi'
import { ApiError } from '@/Lib/Http/Errors'

describe('extractErrorMessage & approvalsApi error normalization', () => {
  it('extracts backend error message from AxiosError instead of status code message', () => {
    const axiosErr = new AxiosError(
      'Request failed with status code 409',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 409,
        statusText: 'Conflict',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          success: false,
          statusCode: 409,
          error: {
            code: 'CONFLICT',
            message: 'This trip is no longer eligible for an outsourced payout.',
            details: null,
          },
        },
      }
    )

    const result = extractErrorMessage(axiosErr)
    expect(result).toBe('This trip is no longer eligible for an outsourced payout.')
    expect(result).not.toContain('Request failed with status code')
  })

  it('approvalsApi.decideApproval throws ApiError with backend message on 409', async () => {
    server.use(
      http.post('/api/v1/staff/approvals/:id/decide', () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 409,
            error: {
              code: 'CONFLICT',
              message: 'This trip is no longer eligible for an outsourced payout.',
              details: null,
            },
          },
          { status: 409 }
        )
      })
    )

    await expect(
      approvalsApi.decideApproval('approval-123', { decision: 'APPROVE' })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      code: 'CONFLICT',
      message: 'This trip is no longer eligible for an outsourced payout.',
    })

    try {
      await approvalsApi.decideApproval('approval-123', { decision: 'APPROVE' })
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
    }
  })
})
