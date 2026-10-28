import { PrismaClient } from '@prisma/client';

export interface DriverAccountSnapshot {
  driverId: string;
  userId: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  passwordHash: string;
}

export interface IDriverAccountSecurityRepository {
  findAccountByDriverId(driverId: string): Promise<DriverAccountSnapshot | null>;
  findUserIdByEmail(email: string): Promise<string | null>;
  findUserIdByPhone(phone: string): Promise<string | null>;
  updateUserEmail(userId: string, email: string): Promise<void>;
  updateUserPhone(userId: string, phone: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
}

export class PrismaDriverAccountSecurityRepository implements IDriverAccountSecurityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAccountByDriverId(driverId: string): Promise<DriverAccountSnapshot | null> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        userId: true,
        user: {
          select: {
            email: true,
            emailVerifiedAt: true,
            phone: true,
            passwordHash: true,
          },
        },
      },
    });
    if (!driver) return null;

    const rawEmail = driver.user.email;
    const email =
      rawEmail && rawEmail.endsWith('@noemail.hired.internal') ? null : rawEmail;

    return {
      driverId: driver.id,
      userId: driver.userId,
      email,
      emailVerified: Boolean(driver.user.emailVerifiedAt),
      phone: driver.user.phone,
      passwordHash: driver.user.passwordHash,
    };
  }

  async findUserIdByEmail(email: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  async findUserIdByPhone(phone: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { phone: phone.trim() },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  async updateUserEmail(userId: string, email: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        email: email.trim().toLowerCase(),
        emailVerifiedAt: new Date(),
      },
    });
  }

  async updateUserPhone(userId: string, phone: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { phone: phone.trim() },
    });
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }
}
