import { Router, type RequestHandler } from 'express';
import { AdminRole, AdminZoneStatus, Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { phoneSchema } from '../../shared/validation/phone';
import { authenticateAdmin } from '../../shared/middleware/authenticate-admin.middleware';
import { validateBody } from '../../shared/middleware/validate-request.middleware';
import { ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import { sendSuccess } from '../../shared/utils/response.util';
import { ADMIN_PROFILE_ERRORS, ADMIN_PROFILE_MESSAGES } from './constants/admin-profile.constants';

const contactSchema = z.object({ supportEmail: z.string().trim().email().max(255).nullable().optional(), supportPhone: phoneSchema.nullable().optional(), secondaryPhone: phoneSchema.nullable().optional(), whatsappOperationsNumber: phoneSchema.nullable().optional(), emergencyNumber: phoneSchema.nullable().optional() }).strict();
const zoneSchema = z.object({ name: z.string().trim().min(1).max(150), address: z.string().trim().min(1).max(1000).nullable().optional(), phone: phoneSchema, status: z.nativeEnum(AdminZoneStatus) }).strict();
const zoneStatusSchema = z.object({ status: z.nativeEnum(AdminZoneStatus) }).strict();
const contactUpdateSchema = contactSchema.refine(value => Object.keys(value).length > 0, 'Provide at least one field');

const requireSuperAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.user?.role !== AdminRole.SUPER_ADMIN) {
    return next(new ForbiddenError('You do not have permission to do that.'));
  }
  next();
};

export function createAdminProfileRouter(db: PrismaClient): Router {
  const router = Router();
  const select = { contactEmail: true, contactPhone: true, secondaryPhone: true, whatsappOperationsNumber: true, emergencyNumber: true, zones: { select: { id: true, name: true, address: true, phone: true, status: true }, orderBy: { id: 'asc' } }, user: { select: { fullName: true, email: true } } } as const;
  const format = (admin: { contactEmail: string | null; contactPhone: string | null; secondaryPhone: string | null; whatsappOperationsNumber: string | null; emergencyNumber: string | null; zones: { id: string; name: string | null; address: string | null; phone: string | null; status: string | null }[]; user: { fullName: string | null; email: string } }) => ({ name: admin.user.fullName, email: admin.user.email, contact: { supportEmail: admin.contactEmail, supportPhone: admin.contactPhone, secondaryPhone: admin.secondaryPhone, whatsappOperationsNumber: admin.whatsappOperationsNumber, emergencyNumber: admin.emergencyNumber }, zones: admin.zones });
  router.use(authenticateAdmin());
  router.get('/', async (_req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const admin = await db.admin.findUnique({ where: { userId: id }, select });
      if (!admin) throw new NotFoundError('Admin');
      sendSuccess(res, { profile: format(admin) }, ADMIN_PROFILE_MESSAGES.PROFILE_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) { next(error); }
  });
  router.post('/zones', requireSuperAdmin, validateBody(zoneSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const zone = await db.adminZone.create({ data: { adminId: id, name: req.body.name, address: req.body.address ?? null, phone: req.body.phone, status: req.body.status } });
      sendSuccess(res, { zone: { id: zone.id, name: zone.name, address: zone.address, phone: zone.phone, status: zone.status } }, ADMIN_PROFILE_MESSAGES.ZONE_ADDED, HTTP_STATUS.CREATED);
    } catch (error) { next(error); }
  });
  router.patch('/zones/:zoneId/status', requireSuperAdmin, validateBody(zoneStatusSchema), async (req, res, next) => {
    try {
      if (!z.string().uuid().safeParse(req.params.zoneId).success) { res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: ADMIN_PROFILE_ERRORS.INVALID_ZONE_ID } }); return; }
      const id = res.locals.user.id ?? res.locals.user.sub;
      const result = await db.adminZone.updateMany({ where: { id: req.params.zoneId, adminId: id }, data: { status: req.body.status } });
      if (!result.count) throw new NotFoundError('Zone');
      const admin = await db.admin.findUnique({ where: { userId: id }, select });
      if (!admin) throw new NotFoundError('Admin');
      sendSuccess(res, { profile: format(admin) }, ADMIN_PROFILE_MESSAGES.ZONE_STATUS_UPDATED, HTTP_STATUS.OK);
    } catch (error) { next(error); }
  });
  router.patch('/contact', requireSuperAdmin, validateBody(contactUpdateSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const admin = await db.admin.update({ where: { userId: id }, data: { contactEmail: req.body.supportEmail, contactPhone: req.body.supportPhone, secondaryPhone: req.body.secondaryPhone, whatsappOperationsNumber: req.body.whatsappOperationsNumber, emergencyNumber: req.body.emergencyNumber }, select });
      sendSuccess(res, { profile: format(admin) }, ADMIN_PROFILE_MESSAGES.CONTACT_UPDATED, HTTP_STATUS.OK);
    } catch (error) {
      next(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025'
        ? new NotFoundError('Admin')
        : error);
    }
  });
  return router;
}
