import { z } from 'zod';

export const registerDriverSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(8),
  firebaseIdToken: z.string().min(1),
});
