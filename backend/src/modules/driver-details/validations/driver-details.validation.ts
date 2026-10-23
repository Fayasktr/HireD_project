import { z } from 'zod';

export const updateBankDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(150),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must contain 9 to 18 digits'),
  ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must be valid'),
});

export const requestProfilePictureUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export const completeProfilePictureUploadSchema = z.object({
  objectKey: z.string().trim().regex(/^driver-profile-images\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i, 'Profile picture object key is invalid'),
});
