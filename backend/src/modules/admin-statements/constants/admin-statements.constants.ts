export const ADMIN_STATEMENTS_MESSAGES = {
  DRAFT_GENERATED: 'Statement draft generated successfully',
  LIST_FETCHED: 'Statements fetched successfully',
  DETAIL_FETCHED: 'Statement details fetched successfully',
  LINE_ITEMS_FETCHED: 'Statement line items fetched successfully',
  SIGNED_OFF: 'Statement signed off successfully',
  VERIFIED: 'Statement verification processed successfully',
  PUBLISHED: 'Statement published successfully',
  ADJUSTED: 'Statement adjustment recorded',
  BANK_PAYMENT_SETTLED: 'Bank payment and UTR settlement recorded successfully',
} as const;

export const ADMIN_STATEMENTS_ERRORS = {
  AUTH_REQUIRED: 'Please sign in to continue.',
  BILLING_REGIONS_FORBIDDEN: 'You do not have access to any billing regions.',
  PARTNER_BILLING_REGIONS_FORBIDDEN: "You do not have access to this partner's billing regions.",
  NO_UNBILLED_TRIPS: 'No unbilled completed trips found for company and month',
  INVALID_SIGN_OFF_STATE: (status: string) =>
    `Statement cannot be signed off from state '${status}'. Must be in 'DRAFT' status.`,
  INVALID_VERIFY_STATE: (status: string) =>
    `Statement cannot be verified from state '${status}'. Must be in 'PENDING_VERIFICATION' status.`,
  FIRST_APPROVAL_REQUIRED: 'Statement must receive a recorded first approval before verification',
  CREATOR_CANNOT_VERIFY: 'The statement creator and first approver cannot verify the statement.',
  REJECTION_REASON_REQUIRED: 'A rejection reason is required',
  INVALID_PUBLISH_STATE: (status: string) =>
    `Statement cannot be published from state '${status}'. Must be in 'VERIFIED' status.`,
  TWO_APPROVALS_REQUIRED: 'Two distinct recorded admin approvals are required before publication',
  ADJUSTMENTS_UNAVAILABLE: 'Statement adjustments are unavailable',
  ALREADY_PAID: 'Statement has already been marked as paid',
  ONLY_PUBLISHED_SETTLEABLE: 'Bank payment can only be settled for published statements',
  PAYMENT_EXCEEDS_OUTSTANDING: (outstanding: string) =>
    `Payment must be positive and at most the outstanding balance (₹${outstanding})`,
  UTR_ALREADY_RECORDED: (utr: string) =>
    `UTR number ${utr} has already been recorded for another statement`,
  STATEMENT_CHANGED_BEFORE_APPROVE: 'Statement changed; reload before approving',
  APPROVAL_CHANGED_BEFORE_VERIFY: 'Statement approval changed; reload before verifying.',
  UNAVAILABLE_FOR_SETTLEMENT: 'Statement is no longer available for settlement',
  SETTLEMENT_EXCEEDS_BALANCE: 'Payment exceeds the outstanding balance',
  UTR_RECORDED: 'This UTR has already been recorded',
  STATEMENT_CHANGED_BEFORE_SETTLE: 'Statement changed before settlement',
  PUBLISH_BEFORE_ADJUST: 'Publish the statement before recording an adjustment',
  REFUND_EXCEEDS_RECEIVED: 'Refund exceeds the remaining amount received',
  CREDIT_NOTE_EXCEEDS_BALANCE: 'Credit note exceeds the outstanding balance',
  ADJUSTMENT_REF_RECORDED: 'This adjustment reference has already been recorded',
  STATEMENT_CHANGED_RETRY: 'Statement changed. Refresh and retry.',
} as const;
