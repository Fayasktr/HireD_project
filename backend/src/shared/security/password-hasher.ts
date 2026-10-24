/**
 * Password hashing port (DIP) — algorithm chosen by module-level adapters.
 */

import argon2 from 'argon2';

export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export class Argon2PasswordHasher implements IPasswordHasher {
  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain);
  }
}

export const argon2PasswordHasher = new Argon2PasswordHasher();
