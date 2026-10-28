import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { authenticateAdmin } from '../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody } from '../../shared/middleware/validate-request.middleware.js';
import { NotFoundError } from '../../shared/errors/app.error.js';
import { sendSuccess } from '../../shared/utils/response.util.js';

const contactSchema = z.object({ supportEmail: z.string().trim().email().max(255).nullable().optional(), supportPhone: z.string().trim().min(1).max(30).nullable().optional(), whatsappOperationsNumber: z.string().trim().min(1).max(30).nullable().optional(), emergencyNumber: z.string().trim().min(1).max(30).nullable().optional() }).strict();
const zoneSchema = z.object({ address: z.string().trim().min(1).max(1000), phone: z.string().trim().min(1).max(30), status: z.enum(['ACTIVE', 'INACTIVE']) }).strict();
const zoneStatusSchema = z.object({ status: z.enum(['ACTIVE', 'INACTIVE']).nullable() }).strict();
const contactUpdateSchema = contactSchema.refine(value => Object.keys(value).length > 0, 'Provide at least one field');

export function createAdminProfileRouter(db: PrismaClient): Router {
  const router = Router();
  const select = { contactEmail: true, contactPhone: true, whatsappOperationsNumber: true, emergencyNumber: true, zoneAddress: true, zonePhone: true, zoneStatus: true, user: { select: { fullName: true, email: true } } } as const;
  const format = (admin: { contactEmail: string | null; contactPhone: string | null; whatsappOperationsNumber: string | null; emergencyNumber: string | null; zoneAddress: string | null; zonePhone: string | null; zoneStatus: string | null; user: { fullName: string | null; email: string } }) => ({ name: admin.user.fullName, email: admin.user.email, contact: { supportEmail: admin.contactEmail, supportPhone: admin.contactPhone, whatsappOperationsNumber: admin.whatsappOperationsNumber, emergencyNumber: admin.emergencyNumber }, zone: { address: admin.zoneAddress, phone: admin.zonePhone, status: admin.zoneStatus } });
  router.use(authenticateAdmin());
  router.get('/', async (_req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const admin = await db.admin.findUnique({ where: { userId: id }, select });
      if (!admin) throw new NotFoundError('Admin');
      sendSuccess(res, { profile: format(admin) }, 'Profile retrieved successfully.', 200);
    } catch (error) { next(error); }
  });
  router.put('/zone', authenticateAdmin({ allowedRoles: ['SUPER_ADMIN'] }), validateBody(zoneSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: { zoneAddress: req.body.address, zonePhone: req.body.phone, zoneStatus: req.body.status }, select });
      sendSuccess(res, { profile: format(admin) }, 'Zone saved successfully.', 200);
    } catch (error) { next(error); }
  });
  router.patch('/zone/status', authenticateAdmin({ allowedRoles: ['SUPER_ADMIN'] }), validateBody(zoneStatusSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: { zoneStatus: req.body.status }, select });
      sendSuccess(res, { profile: format(admin) }, 'Zone status updated successfully.', 200);
    } catch (error) { next(error); }
  });
  router.patch('/contact', authenticateAdmin({ allowedRoles: ['SUPER_ADMIN'] }), validateBody(contactUpdateSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: { contactEmail: req.body.supportEmail, contactPhone: req.body.supportPhone, whatsappOperationsNumber: req.body.whatsappOperationsNumber, emergencyNumber: req.body.emergencyNumber }, select });
      sendSuccess(res, { profile: format(admin) }, 'Contact updated successfully.', 200);
    } catch (error) { next(error); }
  });
  return router;
}
