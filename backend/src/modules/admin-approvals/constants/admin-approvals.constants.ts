export const ADMIN_APPROVALS_MESSAGES = {
  LIST_RETRIEVED: 'Approval requests retrieved successfully.',
  DETAIL_RETRIEVED: 'Approval request retrieved successfully.',
  SUBMITTED: 'Approval request submitted successfully.',
  DECIDED: 'Approval decision recorded successfully.',
} as const;

export const ADMIN_APPROVALS_ERRORS = {
  VALID_COMPANY_ID_REQUIRED: 'A valid company ID is required.',
  LEAD_HEAD_CANNOT_CREATE: 'Lead/Head accounts review requests from the Approvals Desk.',
  USE_WORKFLOW: 'Submit this approval through its workflow.',
  INVALID_APPROVAL_TARGET: 'Invalid approval target for this request type.',
  SALARY_PERCENT_FORBIDDEN: 'You do not have permission to propose a salaried percentage.',
  INVALID_SALARY_PERCENT: 'Specify a salary payout percentage from 0 to 100.',
  NOT_FOUND: 'Approval request not found',
  STATEMENT_ACCESS_FORBIDDEN: 'You do not have access to this statement approval.',
  PAYOUT_PROPOSAL_FORBIDDEN: 'You do not have access to this payout proposal.',
  REGION_ACCESS_FORBIDDEN: 'You do not have access to this approval’s region.',
  ALREADY_RESOLVED: (status: string) => `Approval request is already resolved with status ${status}`,
  SELF_APPROVAL_FORBIDDEN:
    'Self-approval is strictly prohibited. An independent administrator must review this request.',
  DECIDE_STAGE_FORBIDDEN: 'You do not have permission to decide this approval stage.',
  STATEMENT_VERIFICATION_UNAVAILABLE: 'Statement verification is unavailable.',
  INVALID_CREDIT_LIMIT: 'Approval payload has invalid creditLimit',
  INVALID_CLIENT_CHART: 'Approval payload has invalid client price chart data',
  INVALID_DRIVER_CHART: 'Approval payload has invalid driver payout chart data',
  NO_DRIVER_SALARY_FIELDS: 'Approval payload contains no driver salary fields',
  TRIP_INELIGIBLE_FOR_PAYOUT: 'This trip is no longer eligible for an outsourced payout decision.',
  INVALID_OUTSOURCED_AMOUNT: 'Approval has an invalid outsourced amount.',
  STATEMENT_USE_WORKFLOW: 'Statement approvals must use the statement verification workflow.',
  INVALID_OUTSOURCED_TARGET: 'Invalid outsourced approval target.',
  STAGE_ALREADY_CHANGED: 'This approval stage has already changed.',
  ALREADY_DECIDED_CONCURRENTLY: 'Approval request was already decided concurrently',
} as const;
