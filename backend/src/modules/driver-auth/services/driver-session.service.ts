import { IDriverAuthRepository } from '../repositories/driver-auth.repository.js';
import { DriverAuthStatus } from '../types/driver-auth.types.js';
import { DriverTokenService, driverTokenService } from './driver-token.service.js';

export interface DriverSessionIssuer {
  issue(driverId: string, status: DriverAuthStatus, ipAddress?: string, userAgent?: string): Promise<{ accessToken: string; refreshToken: string }>;
}

export interface DriverRefreshTokenIssuer {
  issueRefreshToken(driverId: string, ipAddress?: string, userAgent?: string): Promise<string>;
}

export class DriverSessionService implements DriverSessionIssuer, DriverRefreshTokenIssuer {
  constructor(
    private readonly repository: Pick<IDriverAuthRepository, 'createRefreshToken'>,
    private readonly tokenService: DriverTokenService = driverTokenService,
  ) {}

  async issue(driverId: string, status: DriverAuthStatus, ipAddress?: string, userAgent?: string): Promise<{ accessToken: string; refreshToken: string }> {
    const accessToken = await this.tokenService.issueAccessToken(driverId, status);
    const refreshToken = await this.issueRefreshToken(driverId, ipAddress, userAgent);
    return { accessToken, refreshToken };
  }

  async issueRefreshToken(driverId: string, ipAddress?: string, userAgent?: string): Promise<string> {
    const refresh = await this.tokenService.issueRefreshToken(driverId);
    await this.repository.createRefreshToken(driverId, this.tokenService.hashRefreshToken(refresh.token), refresh.expiresAt, ipAddress, userAgent);
    return refresh.token;
  }
}
