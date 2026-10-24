/**
 * Argon2id password hasher for admin auth (preserves existing credential hashes).
 */

import argon2 from 'argon2';
import { IPasswordHasher } from '../../../shared/security/password-hasher.js';

export class Argon2PasswordHasher implements IPasswordHasher {
  public async hash(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, { type: argon2.argon2id });
  }

  public async verify(passwordHash: string, plainPassword: string): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      // Legacy or malformed hashes are not valid Argon2id credentials.
      return false;
    }
  }
}
