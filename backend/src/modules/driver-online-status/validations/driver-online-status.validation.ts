import { z } from 'zod';

export const updateOnlineStatusSchema = z
  .object({
    isOnline: z.boolean({
      required_error: 'Please choose online or offline.',
      invalid_type_error: 'Online status must be true or false.',
    }),
  })
  .strict();
