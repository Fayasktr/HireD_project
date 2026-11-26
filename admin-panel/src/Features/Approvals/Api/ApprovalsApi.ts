import { httpClient } from '@/Lib/Http/Client'
import { APPROVALS_ENDPOINTS } from './ApprovalsEndpoints'
import type {
  ApprovalRecord,
  ApprovalsListResponse,
  ApprovalsQueryParams,
  CreateApprovalPayload,
  DecideApprovalPayload,
} from '../Types'

export const approvalsApi = {
  async listApprovals(params?: ApprovalsQueryParams): Promise<ApprovalsListResponse> {
    const res = await httpClient.get(APPROVALS_ENDPOINTS.BASE, { params })
    return res.data?.data || res.data
  },

  async getApprovalById(id: string): Promise<ApprovalRecord> {
    const res = await httpClient.get(APPROVALS_ENDPOINTS.DETAIL(id))
    return res.data?.data || res.data
  },

  async createApproval(payload: CreateApprovalPayload): Promise<ApprovalRecord> {
    const res = await httpClient.post(APPROVALS_ENDPOINTS.BASE, payload)
    return res.data?.data || res.data
  },

  async decideApproval(id: string, payload: DecideApprovalPayload): Promise<ApprovalRecord> {
    const res = await httpClient.post(APPROVALS_ENDPOINTS.DECIDE(id), payload)
    return res.data?.data || res.data
  },
}
