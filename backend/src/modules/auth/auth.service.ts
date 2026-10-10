// ==============================================================================
// Auth Service: Business Logic Contract & Scaffolding (S in MVCS)
// Enforces Dependency Inversion Principle (DIP): Depends strictly on IAuthRepository
// ==============================================================================

import { IAuthRepository } from './auth.repository.js';
import { UserEntity, LoginDto, TokenPairDto, CreateUserDto } from './auth.types.js';

export interface IAuthService {
  register(dto: CreateUserDto): Promise<UserEntity>;
  login(dto: LoginDto, ip?: string, userAgent?: string): Promise<{ user: UserEntity; tokens: TokenPairDto }>;
  refreshToken(token: string): Promise<TokenPairDto>;
  logout(token: string): Promise<boolean>;
  getProfile(userId: string): Promise<UserEntity>;
}

export class AuthService implements IAuthService {
  constructor(public readonly authRepository: IAuthRepository) {}

  public async register(_dto: CreateUserDto): Promise<UserEntity> {
    throw new Error('Method not implemented. Business logic will be implemented in subsequent phase.');
  }

  public async login(
    _dto: LoginDto,
    _ip?: string,
    _userAgent?: string
  ): Promise<{ user: UserEntity; tokens: TokenPairDto }> {
    throw new Error('Method not implemented. Business logic will be implemented in subsequent phase.');
  }

  public async refreshToken(_token: string): Promise<TokenPairDto> {
    throw new Error('Method not implemented. Business logic will be implemented in subsequent phase.');
  }

  public async logout(_token: string): Promise<boolean> {
    throw new Error('Method not implemented. Business logic will be implemented in subsequent phase.');
  }

  public async getProfile(_userId: string): Promise<UserEntity> {
    throw new Error('Method not implemented. Business logic will be implemented in subsequent phase.');
  }
}
