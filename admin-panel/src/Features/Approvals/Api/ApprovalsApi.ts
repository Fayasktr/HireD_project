import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { APPROVALS_ENDPOINTS } from './Endpoints'
import type {
  ApprovalRecord,
  ApprovalsListResponse,
  ApprovalsQueryParams,
  CreateApprovalPayload,
  DecideApprovalPayload,
} from '../Types'

export const approvalsApi = {
  async listApprovals(params?: ApprovalsQueryParams): Promise<ApprovalsListResponse> {
    try {
      const res = await httpClient.get(APPROVALS_ENDPOINTS.BASE, { params })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getApprovalById(id: string): Promise<ApprovalRecord> {
    try {
      const res = await httpClient.get(APPROVALS_ENDPOINTS.DETAIL(id))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createApproval(payload: CreateApprovalPayload): Promise<ApprovalRecord> {
    try {
      const res = await httpClient.post(APPROVALS_ENDPOINTS.BASE, payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async decideApproval(id: string, payload: DecideApprovalPayload): Promise<ApprovalRecord> {
    try {
      const res = await httpClient.post(APPROVALS_ENDPOINTS.DECIDE(id), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
