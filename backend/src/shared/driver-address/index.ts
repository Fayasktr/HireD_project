import { z } from 'zod';

export interface DriverAddressObject {
  houseName: string;
  addressLine: string;
  district: string;
  state: string;
  pinCode: string;
}

export interface UpsertDriverAddressDto {
  sameAsPermanent: boolean;
  permanent: DriverAddressObject;
  current?: DriverAddressObject;
}

export interface NormalizedDriverAddressInput {
  sameAsPermanent: boolean;
  permanent: DriverAddressObject;
  current: DriverAddressObject;
}

export interface DriverAddressResponseDto {
  sameAsPermanent: boolean;
  permanent: DriverAddressObject;
  current: DriverAddressObject;
  updatedAt: string;
}

export interface DriverAddressRecord {
  sameAsPermanent: boolean;
  permHouseName: string;
  permAddressLine: string;
  permDistrict: string;
  permState: string;
  permPinCode: string;
  currHouseName: string;
  currAddressLine: string;
  currDistrict: string;
  currState: string;
  currPinCode: string;
  updatedAt: Date;
}

export const addressObjectSchema = z.object({
  houseName: z.string().trim().min(1, 'House name is required.').max(100, 'House name must be at most 100 characters.'),
  addressLine: z.string().trim().min(1, 'Address line is required.').max(200, 'Address line must be at most 200 characters.'),
  district: z.string().trim().min(1, 'District is required.').max(100, 'District must be at most 100 characters.'),
  state: z.string().trim().min(1, 'State is required.').max(100, 'State must be at most 100 characters.'),
  pinCode: z.string().trim().regex(/^\d{6}$/, 'PIN code must be exactly 6 digits.'),
}).strict();

export const upsertDriverAddressSchema = z.object({
  sameAsPermanent: z.boolean(),
  permanent: addressObjectSchema,
  current: addressObjectSchema.optional(),
}).strict().superRefine((val, ctx) => {
  if (!val.sameAsPermanent && !val.current) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['current'],
      message: 'Current address is required when it differs from permanent address.',
    });
  }
});

/** Normalizes an address payload, copying permanent to current when `sameAsPermanent` is true. */
export function normalizeDriverAddressInput(dto: UpsertDriverAddressDto): NormalizedDriverAddressInput {
  return {
    sameAsPermanent: dto.sameAsPermanent,
    permanent: dto.permanent,
    current: dto.sameAsPermanent ? { ...dto.permanent } : dto.current!,
  };
}

/** Converts normalized address input into flat Prisma persistence columns. */
export function toDriverAddressPersistence(input: NormalizedDriverAddressInput) {
  return {
    sameAsPermanent: input.sameAsPermanent,
    permHouseName: input.permanent.houseName,
    permAddressLine: input.permanent.addressLine,
    permDistrict: input.permanent.district,
    permState: input.permanent.state,
    permPinCode: input.permanent.pinCode,
    currHouseName: input.current.houseName,
    currAddressLine: input.current.addressLine,
    currDistrict: input.current.district,
    currState: input.current.state,
    currPinCode: input.current.pinCode,
  };
}

/** Maps a Prisma `DriverAddress` record to the API response DTO. */
export function mapDriverAddressRecord(record: DriverAddressRecord): DriverAddressResponseDto {
  return {
    sameAsPermanent: record.sameAsPermanent,
    permanent: {
      houseName: record.permHouseName,
      addressLine: record.permAddressLine,
      district: record.permDistrict,
      state: record.permState,
      pinCode: record.permPinCode,
    },
    current: {
      houseName: record.currHouseName,
      addressLine: record.currAddressLine,
      district: record.currDistrict,
      state: record.currState,
      pinCode: record.currPinCode,
    },
    updatedAt: record.updatedAt.toISOString(),
  };
}

export const DRIVER_ADDRESS_SELECT = {
  sameAsPermanent: true,
  permHouseName: true,
  permAddressLine: true,
  permDistrict: true,
  permState: true,
  permPinCode: true,
  currHouseName: true,
  currAddressLine: true,
  currDistrict: true,
  currState: true,
  currPinCode: true,
  updatedAt: true,
} as const;
