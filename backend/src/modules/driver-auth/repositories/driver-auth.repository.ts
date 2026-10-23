import { PrismaClient } from '@prisma/client';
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
  findByEmailOrPhone(email: string, phone: string): Promise<DriverRecord | null>;
  findByEmail(email: string): Promise<DriverRecord | null>;
  findByPhone(phone: string): Promise<DriverRecord | null>;
  findById(driverId: string): Promise<DriverRecord | null>;
  findProfileById(driverId: string): Promise<DriverProfile | null>;
  createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord>;
  createRefreshToken(driverId: string, tokenHash: string, expiresAt: Date, ipAddress?: string | null, userAgent?: string | null): Promise<void>;
  findRefreshToken(tokenHash: string): Promise<DriverRefreshTokenRecord | null>;
  revokeRefreshToken(tokenHash: string): Promise<boolean>;
  updatePassword(driverId: string, passwordHash: string): Promise<void>;
  revokeAllRefreshTokens(driverId: string): Promise<void>;
}

export class PrismaDriverAuthRepository implements IDriverAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}
  // The generated client is refreshed by the migration workflow; keep the repository
  // boundary independent from generated Prisma delegate typings during scaffolding.
  private get db(): any { return this.prisma as any; }
  async findByEmailOrPhone(email: string, phone: string): Promise<DriverRecord | null> {
    // A driver cannot register twice with the same contact detail.
    return this.db.driver.findFirst({ where: { OR: [{ email }, { phone }] }, select: { id: true, email: true, phone: true, passwordHash: true, status: true } });
  }
  async findByEmail(email: string): Promise<DriverRecord | null> {
    return this.db.driver.findUnique({ where: { email }, select: { id: true, email: true, phone: true, passwordHash: true, status: true } });
  }
  async findByPhone(phone: string): Promise<DriverRecord | null> {
    return this.db.driver.findUnique({ where: { phone }, select: { id: true, email: true, phone: true, passwordHash: true, status: true } });
  }
  async findById(driverId: string): Promise<DriverRecord | null> {
    return this.db.driver.findUnique({ where: { id: driverId }, select: { id: true, email: true, phone: true, passwordHash: true, status: true } });
  }
  async findProfileById(driverId: string): Promise<DriverProfile | null> {
    return this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true, driverCode: true, fullName: true, email: true, phone: true, status: true,
        district: true, pincode: true, locality: true, vehicleType: true, vehicleNumber: true, vehicleModel: true,
        profileImageUrl: true,
      },
    });
  }
  async createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord> {
    return this.db.driver.create({ data: { driverCode: data.driverCode, fullName: data.name, email: data.email, phone: data.phone, passwordHash: data.passwordHash }, select: { id: true, email: true, phone: true, passwordHash: true, status: true } });
  }
  async createRefreshToken(driverId: string, tokenHash: string, expiresAt: Date, ipAddress?: string | null, userAgent?: string | null): Promise<void> {
    await this.db.driverRefreshToken.create({ data: { driverId, tokenHash, expiresAt, ipAddress: ipAddress ?? null, userAgent: userAgent ?? null } });
  }
  async findRefreshToken(tokenHash: string): Promise<DriverRefreshTokenRecord | null> {
    return this.db.driverRefreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, driverId: true, tokenHash: true, isRevoked: true, expiresAt: true, driver: { select: { id: true, email: true, phone: true, status: true } } },
    });
  }
  async revokeRefreshToken(tokenHash: string): Promise<boolean> {
    const result = await this.db.driverRefreshToken.updateMany({ where: { tokenHash, isRevoked: false }, data: { isRevoked: true } });
    return result.count === 1;
  }
  async updatePassword(driverId: string, passwordHash: string): Promise<void> {
    await this.db.driver.update({ where: { id: driverId }, data: { passwordHash } });
  }
  async revokeAllRefreshTokens(driverId: string): Promise<void> {
    await this.db.driverRefreshToken.updateMany({ where: { driverId, isRevoked: false }, data: { isRevoked: true } });
  }
}
