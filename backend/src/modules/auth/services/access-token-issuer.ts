/**
 * Access-token issuance port + JWT (HS256) adapter.
 */

import jwt from 'jsonwebtoken';
import { JwtTokenPayload } from '../types/auth.types.js';

export interface IAccessTokenIssuer {
  issue(payload: JwtTokenPayload, expiresInSeconds?: number): string;
  verify(token: string): JwtTokenPayload;
}

export class JwtAccessTokenIssuer implements IAccessTokenIssuer {
  private readonly secret: string;
  private readonly defaultExpiresInSeconds: number;

  constructor(secret?: string, defaultExpiresInSeconds = 900) {
    this.secret =
      secret ||
      process.env.JWT_ACCESS_SECRET ||
      process.env.JWT_SECRET ||
      'hired-default-dev-jwt-secret-2026';
    this.defaultExpiresInSeconds = defaultExpiresInSeconds;
  }

  public issue(payload: JwtTokenPayload, expiresInSeconds?: number): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: expiresInSeconds ?? this.defaultExpiresInSeconds,
      algorithm: 'HS256',
    });
  }

  public verify(token: string): JwtTokenPayload {
    return jwt.verify(token, this.secret) as JwtTokenPayload;
  }
}
