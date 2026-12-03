import { z } from 'zod';

export const tripLogsParamSchema = z
  .object({
    id: z.string().uuid('Invalid trip ID'),
  })
  .strict();
