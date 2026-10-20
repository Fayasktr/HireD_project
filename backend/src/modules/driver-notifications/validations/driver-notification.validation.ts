import { z } from 'zod';

export const sendDriverNotificationSchema = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(500),
  data: z.record(z.string().max(256)).optional(),
  driverIds: z.array(z.string().uuid()).min(1).optional(),
});
