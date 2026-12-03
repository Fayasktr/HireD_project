import { TripCategory } from '@prisma/client';

export const B2B_TRIP_CATEGORIES = [
  TripCategory.DELIVERY,
  TripCategory.RETURN,
  TripCategory.VEHICLE_CHANGE,
  TripCategory.OTHER_WORKS,
] as const;

export const CHECKLIST_STEP_TYPES = ['checkbox', 'photo', 'number', 'text'] as const;

export const COMPANY_TRIP_REQUEST_MESSAGES = {
  CREATED: 'Your driver request has been sent. We will update you when a driver is assigned.',
  LIST_RETRIEVED: 'Your driver requests are ready.',
  ACTIVE_TRIPS_RETRIEVED: 'Your active trips are ready.',
  DRAFTS_RETRIEVED: 'Your drafts are ready.',
  DETAIL_RETRIEVED: 'Your driver request is ready.',
  UPDATED: 'Your driver request has been updated.',
  CANCELLED: 'Your driver request has been cancelled.',
  DRAFT_RETRIEVED: 'Your draft is ready.',
  DRAFT_SAVED: 'Your draft has been saved.',
  DRAFT_UPDATED: 'Your draft has been updated.',
  DRAFT_SUBMITTED: 'Your driver request has been sent. We will update you when a driver is assigned.',
  DRAFT_DELETED: 'Your draft has been deleted.',
  TRACKING_RETRIEVED: 'Order tracking telemetry retrieved successfully.',
  DELIVERY_OTP_RETRIEVED: 'Delivery OTP retrieved successfully.',
  ORDER_CANCELLED: 'Order cancelled successfully.',
} as const;

export const COMPANY_TENANT_ERRORS = {
  AUTH_REQUIRED: 'Company authentication is required.',
  ACCOUNT_INACTIVE: 'Your company account is inactive. Please contact operations.',
  TENANT_FORBIDDEN: 'You do not have access to this company resource.',
} as const;
