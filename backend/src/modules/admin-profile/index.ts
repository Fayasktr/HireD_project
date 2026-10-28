import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { authenticateAdmin } from '../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody } from '../../shared/middleware/validate-request.middleware.js';
import { NotFoundError } from '../../shared/errors/app.error.js';
import { sendSuccess } from '../../shared/utils/response.util.js';

const contactSchema = z.object({ email: z.string().trim().email().max(255).nullable().optional(), phone: z.string().trim().min(1).max(30).nullable().optional() }).strict();
const zoneStatusSchema = z.object({ status: z.enum(['ACTIVE', 'INACTIVE']).nullable() }).strict();
const contactUpdateSchema = contactSchema.refine(value => Object.keys(value).length > 0, 'Provide at least one field');

const schema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  contact: contactSchema.optional(),
  zone: z.object({ address: z.string().trim().min(1).max(1000).nullable().optional(), phone: z.string().trim().min(1).max(30).nullable().optional(), status: z.enum(['ACTIVE', 'INACTIVE']).nullable().optional() }).strict().optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'Provide at least one field');

export function createAdminProfileRouter(db: PrismaClient): Router {
  const router = Router();
  const select = { contactEmail: true, contactPhone: true, zoneAddress: true, zonePhone: true, zoneStatus: true, user: { select: { fullName: true, email: true } } } as const;
  const format = (admin: { contactEmail: string | null; contactPhone: string | null; zoneAddress: string | null; zonePhone: string | null; zoneStatus: string | null; user: { fullName: string | null; email: string } }) => ({ name: admin.user.fullName, email: admin.user.email, contact: { email: admin.contactEmail, phone: admin.contactPhone }, zone: { address: admin.zoneAddress, phone: admin.zonePhone, status: admin.zoneStatus } });
  router.use(authenticateAdmin());
  router.get('/', async (_req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const admin = await db.admin.findUnique({ where: { userId: id }, select });
      if (!admin) throw new NotFoundError('Admin');
      sendSuccess(res, { profile: format(admin) }, 'Profile retrieved successfully.', 200);
    } catch (error) { next(error); }
  });
  router.patch('/', validateBody(schema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const body = schema.parse(req.body);
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: {
        contactEmail: body.contact?.email, contactPhone: body.contact?.phone,
        zoneAddress: body.zone?.address, zonePhone: body.zone?.phone, zoneStatus: body.zone?.status,
        ...(body.name !== undefined ? { user: { update: { fullName: body.name } } } : {}),
      }, select });
      sendSuccess(res, { profile: format(admin) }, 'Profile updated successfully.', 200);
    } catch (error) { next(error); }
  });
  router.patch('/zone/status', validateBody(zoneStatusSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: { zoneStatus: req.body.status }, select });
      sendSuccess(res, { profile: format(admin) }, 'Zone status updated successfully.', 200);
    } catch (error) { next(error); }
  });
  router.patch('/contact', validateBody(contactUpdateSchema), async (req, res, next) => {
    try {
      const id = res.locals.user.id ?? res.locals.user.sub;
      const existing = await db.admin.findUnique({ where: { userId: id }, select: { userId: true } });
      if (!existing) throw new NotFoundError('Admin');
      const admin = await db.admin.update({ where: { userId: id }, data: { contactEmail: req.body.email, contactPhone: req.body.phone }, select });
      sendSuccess(res, { profile: format(admin) }, 'Contact updated successfully.', 200);
    } catch (error) { next(error); }
  });
  return router;
}
