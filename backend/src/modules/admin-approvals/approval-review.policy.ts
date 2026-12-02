import { env } from '@/config/env.config.js';
import type { ApprovalRequestRecord, ApprovalReviewer } from './types/approvals.types.js';

function coversCompanyRegions(companyRegionIds: string[], reviewerRegionIds: string[]): boolean {
  return companyRegionIds.length > 0 && companyRegionIds.every(id => reviewerRegionIds.includes(id));
}

export function canReviewApproval(record: ApprovalRequestRecord, reviewer: ApprovalReviewer): boolean {
  if (record.status !== 'PENDING' || record.requestedById === reviewer.id ||
      record.confirmedById === reviewer.id) return false;

  const { role } = reviewer;
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
  if (record.requestType === 'OUTSOURCED_PAYOUT') {
    if (record.targetType !== 'TRIP') return false;
    if (record.outsourcedReviewStage === 'ADMIN_CONFIRMATION') return isAdmin;
    return record.outsourcedReviewStage === 'LEAD_HEAD_SIGN_OFF' && role === 'LEAD_HEAD';
  }
  if (record.targetType === 'STATEMENT') return isAdmin || role === 'ACCOUNTS';
  if (record.requestType === 'BACKDATED_TRIP') return false;
  if (isAdmin) return true;
  if (role !== 'LEAD_HEAD') return false;

  const configured = env.LEAD_HEAD_APPROVALS;
  if (record.targetType === 'COMPANY' && record.targetId !== 'GLOBAL') {
    return (record.requestType === 'COMPANY_CREDIT_LIMIT' || record.requestType === 'CLIENT_PRICE_CHART') &&
      configured.includes(record.requestType) &&
      coversCompanyRegions(record.companyRegionIds ?? [], reviewer.regionIds ?? []);
  }
  if (record.requestType === 'DRIVER_SALARY_CHANGE' && record.targetType === 'DRIVER') {
    const payload = record.payloadJson;
    return configured.includes(record.requestType) && Boolean(payload && typeof payload === 'object' &&
      !Array.isArray(payload) && 'salaryPayoutPercent' in payload && !('monthlySalary' in payload));
  }
  return false;
}
