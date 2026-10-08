import { PrismaClient } from '@prisma/client';
import { RegisterDriverDto } from './driver-auth.types.js';

export interface DriverRecord { id: string; status: 'PENDING_ONBOARDING' | 'ACTIVE' | 'SUSPENDED'; }
export interface IDriverAuthRepository {
  findByEmailOrPhone(email: string, phone: string): Promise<DriverRecord | null>;
  createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord>;
  createOtp(driverId: string, codeHash: string, expiresAt: Date): Promise<void>;
}

export class PrismaDriverAuthRepository implements IDriverAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}
  // The generated client is refreshed by the migration workflow; keep the repository
  // boundary independent from generated Prisma delegate typings during scaffolding.
  private get db(): { driver: any; driverOtpVerification: any } { return this.prisma as any; }
  async findByEmailOrPhone(email: string, phone: string): Promise<DriverRecord | null> {
    // A driver cannot register twice with the same contact detail.
    return this.db.driver.findFirst({ where: { OR: [{ email }, { phone }] }, select: { id: true, status: true } });
  }
  async createDriver(data: RegisterDriverDto & { passwordHash: string; driverCode: string }): Promise<DriverRecord> {
    return this.db.driver.create({ data: { driverCode: data.driverCode, fullName: data.name, email: data.email, phone: data.phone, passwordHash: data.passwordHash }, select: { id: true, status: true } });
  }
  async createOtp(driverId: string, codeHash: string, expiresAt: Date): Promise<void> {
    // Keep OTP records linked to the driver who requested them.
    await this.db.driverOtpVerification.create({ data: { driverId, codeHash, expiresAt } });
  }
}
