/**
 * ==============================================================================
 * Admin Concerns Domain Types & DTOs
 * File: admin-concerns.types.ts (Full Dot Notation per agent.md)
 * Pure domain contracts, DTOs, and interface definitions
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

export type AdminConcernType = 'ALL' | 'PRE_TRIP' | 'EMERGENCY';
export type AdminConcernStatus = 'ALL' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED_BY_ADMIN';

export type AdminConcernReason =
  | 'SCHEDULE_CONFLICT'
  | 'FAMILY_EMERGENCY'
  | 'VEHICLE_ISSUE'
  | 'UNABLE_TO_REACH_PICKUP'
  | 'ACCIDENT'
  | 'FLAT_TIRE'
  | 'VEHICLE_BREAKDOWN'
  | 'MEDICAL_EMERGENCY'
  | 'POLICE_ISSUE'
  | 'OTHER';

export interface AdminConcernsQueryDto {
  regionIds?: string[];
  type?: AdminConcernType;
  status?: AdminConcernStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminConcernDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  district: string;
  vehicleType: string;
  vehicleNumber: string;
  vehicleModel?: string;
}

export interface AdminConcernRouteDto {
  pickupAddress: string;
  dropAddress: string;
  scheduledAt: string;
}

export interface AdminConcernItemDto {
  id: string;
  tripId: string;
  tripCode: string;
  tripStatus: string;
  companyName: string;
  type: string;
  reason: string;
  description: string;
  status: string;
  remark?: string | null;
  acknowledgedAt?: string | null;
  raisedAt: string;
  latitude?: number | null;
  longitude?: number | null;
  driver: AdminConcernDriverDto;
  route: AdminConcernRouteDto;
}

export interface AdminConcernsSummaryDto {
  totalConcerns: number;
  pendingCount: number;
  emergencyCount: number;
  preTripCount: number;
  approvedCount: number;
  rejectedCount: number;
}

export interface AdminConcernsPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AdminConcernsListResultDto {
  concerns: AdminConcernItemDto[];
  summary: AdminConcernsSummaryDto;
  pagination: AdminConcernsPaginationDto;
}

export interface ApproveConcernDto {
  remark?: string;
}

export interface RejectConcernDto {
  reason: string;
}

export interface IAdminConcernsRepository {
  acknowledgeConcern?(id: string, actorId: string, regionIds?: string[]): Promise<void>;
  findConcerns(query: AdminConcernsQueryDto): Promise<{
    items: AdminConcernItemDto[];
    total: number;
    summary: AdminConcernsSummaryDto;
  }>;
  findConcernById(id: string): Promise<AdminConcernItemDto | null>;
  approveConcern(id: string, remark?: string): Promise<AdminConcernItemDto>;
  rejectConcern(id: string, reason: string): Promise<AdminConcernItemDto>;
}

export interface IAdminConcernsService {
  acknowledgeConcern(id: string, actorId: string, regionIds?: string[]): Promise<void>;
  getConcerns(query: AdminConcernsQueryDto): Promise<AdminConcernsListResultDto>;
  approveConcern(id: string, dto: ApproveConcernDto, actorAdminId?: string): Promise<AdminConcernItemDto>;
  rejectConcern(id: string, dto: RejectConcernDto, actorAdminId?: string): Promise<AdminConcernItemDto>;
}

export interface IAdminConcernsController {
  acknowledgeConcern(req: Request, res: Response, next: NextFunction): Promise<void>;
  getConcerns(req: Request, res: Response, next?: NextFunction): Promise<void>;
  approveConcern(req: Request, res: Response, next?: NextFunction): Promise<void>;
  rejectConcern(req: Request, res: Response, next?: NextFunction): Promise<void>;
}

