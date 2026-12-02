import { DriverDevicePlatform, Prisma, PrismaClient, UserStatus } from '@prisma/client';
import { ConflictError } from '@/shared/errors/app.error.js';
import { DriverAuthStatus, DriverProfile, RegisterDriverDto } from '../types/driver-auth.types.js';

export interface DriverRecord { id: string; email: string | null; phone: string; passwordHash: string; status: DriverAuthStatus; }
export interface DriverRefreshTokenRecord {
  id: string;
  driverId: string;
  tokenHash: string;
  isRevoked: boolean;
  expiresAt: Date;
  driver: Pick<DriverRecord, 'id' | 'email' | 'phone' | 'status'>;
}
export interface IDriverAuthRepository {
  isRegistrationContactInUse(email: string, phone: string): Promise<boolean>;
  findByEmail(email: string): Promise<DriverRecord | null>;
  findByPhone(phone: string): Promise<DriverRecord | null>;
  findById(driverId: string): Promise<DriverRecord | null>;
  findProfileById(driverId: string): Promise<DriverProfile | null>;
  createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord>;
  upsertDriverDevice(driverId: string, fcmToken: string, platform?: DriverDevicePlatform): Promise<void>;
  deactivateDriverDevice(fcmToken: string): Promise<void>;
  createRefreshToken(driverId: string, tokenHash: string, expiresAt: Date, ipAddress?: string | null, userAgent?: string | null): Promise<void>;
  findRefreshToken(tokenHash: string): Promise<DriverRefreshTokenRecord | null>;
  revokeRefreshToken(tokenHash: string): Promise<boolean>;
  updatePassword(driverId: string, passwordHash: string): Promise<void>;
  revokeAllRefreshTokens(driverId: string): Promise<void>;
}

export const REGISTRATION_CONTACT_CONFLICT = 'This email or phone is already in use';

type DriverWithUser = {
  id: string;
  status: DriverAuthStatus;
  user: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string | null;
  };
};

const driverAuthSelect = {
  id: true,
  status: true,
  user: {
    select: {
      email: true,
      phone: true,
      passwordHash: true,
      fullName: true,
    },
  },
} as const;

export class PrismaDriverAuthRepository implements IDriverAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private toDriverRecord(raw: DriverWithUser): DriverRecord {
    return {
      id: raw.id,
      email: raw.user.email,
      phone: raw.user.phone ?? '',
      passwordHash: raw.user.passwordHash,
      status: raw.status,
    };
  }

  async isRegistrationContactInUse(email: string, phone: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
      select: { id: true },
    });
    return user !== null;
  }

  async findByEmail(email: string): Promise<DriverRecord | null> {
    const record = await this.prisma.driver.findFirst({
      where: { user: { email } },
      select: driverAuthSelect,
    });
    return record ? this.toDriverRecord(record as DriverWithUser) : null;
  }

  async findByPhone(phone: string): Promise<DriverRecord | null> {
    const record = await this.prisma.driver.findFirst({
      where: { user: { phone } },
      select: driverAuthSelect,
    });
    return record ? this.toDriverRecord(record as DriverWithUser) : null;
  }

  async findById(driverId: string): Promise<DriverRecord | null> {
    const record = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: driverAuthSelect,
    });
    return record ? this.toDriverRecord(record as DriverWithUser) : null;
  }

  async findProfileById(driverId: string): Promise<DriverProfile | null> {
    const record = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        status: true,
        zone: true,
        vehicleTypes: true,
        fuelTypes: true,
        gearTypes: true,
        profileImageUrl: true,
        user: {
          select: {
            fullName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
    if (!record) return null;
    return {
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.user.fullName ?? '',
      email: record.user.email,
      phone: record.user.phone ?? '',
      status: record.status as DriverAuthStatus,
      zone: record.zone,
      vehicleTypes: record.vehicleTypes,
      fuelTypes: record.fuelTypes,
      gearTypes: record.gearTypes,
      profileImageUrl: record.profileImageUrl,
    };
  }

  async createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord> {
    const record = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: data.name,
          email: data.email,
          phone: data.phone,
          passwordHash: data.passwordHash,
          status: UserStatus.ACTIVE,
        },
      });

      return tx.driver.create({
        data: {
          userId: user.id,
          driverCode: data.driverCode,
        },
        select: driverAuthSelect,
      });
    }).catch((error: unknown) => {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        Array.isArray(error.meta?.target) &&
        error.meta.target.some((field) => field === 'email' || field === 'phone')
      ) {
        throw new ConflictError(REGISTRATION_CONTACT_CONFLICT);
      }
      throw error;
    });

    return this.toDriverRecord(record as DriverWithUser);
  }

  async createRefreshToken(driverId: string, tokenHash: string, expiresAt: Date, ipAddress?: string | null, userAgent?: string | null): Promise<void> {
    await this.prisma.driverRefreshToken.create({
      data: {
        driverId,
        tokenHash,
        expiresAt,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      },
    });
  }

  async findRefreshToken(tokenHash: string): Promise<DriverRefreshTokenRecord | null> {
    const record = await this.prisma.driverRefreshToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        driverId: true,
        tokenHash: true,
        isRevoked: true,
        expiresAt: true,
        driver: { select: driverAuthSelect },
      },
    });
    if (!record) return null;
    const driver = this.toDriverRecord(record.driver as DriverWithUser);
    return {
      id: record.id,
      driverId: record.driverId,
      tokenHash: record.tokenHash,
      isRevoked: record.isRevoked,
      expiresAt: record.expiresAt,
      driver: {
        id: driver.id,
        email: driver.email,
        phone: driver.phone,
        status: driver.status,
      },
    };
  }

  async revokeRefreshToken(tokenHash: string): Promise<boolean> {
    const result = await this.prisma.driverRefreshToken.updateMany({
      where: { tokenHash, isRevoked: false },
      data: { isRevoked: true },
    });
    return result.count === 1;
  }

  async updatePassword(driverId: string, passwordHash: string): Promise<void> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { userId: true },
    });
    if (!driver) return;
    await this.prisma.user.update({
      where: { id: driver.userId },
      data: { passwordHash },
    });
  }

  async revokeAllRefreshTokens(driverId: string): Promise<void> {
    await this.prisma.driverRefreshToken.updateMany({
      where: { driverId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async upsertDriverDevice(
    driverId: string,
    fcmToken: string,
    platform: DriverDevicePlatform = DriverDevicePlatform.ANDROID,
  ): Promise<void> {
    const now = new Date();
    await this.prisma.driverDevice.upsert({
      where: { fcmToken },
      create: {
        driverId,
        fcmToken,
        platform,
        isActive: true,
        lastSeen: now,
      },
      update: {
        driverId,
        platform,
        isActive: true,
        lastSeen: now,
      },
    });
  }

  async deactivateDriverDevice(fcmToken: string): Promise<void> {
    await this.prisma.driverDevice.updateMany({
      where: { fcmToken, isActive: true },
      data: { isActive: false, lastSeen: new Date() },
    });
  }
}
