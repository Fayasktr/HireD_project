import type { Request, Response } from 'express';

export interface RequestActorIdentity {
  id?: string;
  sub?: string;
  adminId?: string;
  role?: string;
  canViewPrices?: boolean;
  regionIds?: string[];
  companyId?: string;
}

type RequestWithActor = Request & {
  user?: RequestActorIdentity;
  admin?: RequestActorIdentity;
  company?: RequestActorIdentity;
};

export function getRequestActor(req: Request, res: Response): RequestActorIdentity | undefined {
  const typedReq = req as RequestWithActor;
  const localsUser = (res.locals as { user?: RequestActorIdentity } | undefined)?.user;
  return typedReq.admin ?? typedReq.user ?? localsUser;
}

export function getRequestActorId(req: Request, res: Response): string | undefined {
  const typedReq = req as RequestWithActor;
  const localsUser = (res.locals as { user?: RequestActorIdentity } | undefined)?.user;
  return (
    typedReq.admin?.id ??
    typedReq.user?.id ??
    typedReq.user?.sub ??
    localsUser?.id ??
    localsUser?.sub
  );
}

export function getRequestCompanyId(req: Request, res: Response): string | undefined {
  const typedReq = req as RequestWithActor;
  const localsCompany = (res.locals as { company?: RequestActorIdentity } | undefined)?.company;
  return (
    typedReq.company?.companyId ??
    typedReq.company?.sub ??
    typedReq.company?.id ??
    typedReq.user?.companyId ??
    localsCompany?.companyId
  );
}
