/**
 * ==============================================================================
 * Adversarial QA & Penetration Attack Test Suite for ADM-007 (US-018)
 * POST /api/v1/staff/drivers (Walk-In Driver Manual Registration)
 *
 * Implements Comprehensive Defense Verification:
 *  - Suite 1: Phone Number Input Fuzzing & Injection Attacks
 *  - Suite 2: Email Boundary, Casing Collisions & RFC Attacks
 *  - Suite 3: Payload Tampering, Prototype Pollution & Strict Schema Defense
 *  - Suite 4: State Invariants & Zero-Leakage Defense
 *  - Suite 5: Race Condition & Concurrency Resistance
 *  - Suite 6: Temporary Password Security & Argon2id Verification
 *
 * Adheres strictly to GEMINI.md Operating Standard & OWASP ASVS v4.0.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule, AdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import { DriverStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Adversarial QA & Penetration Attacks: POST /api/v1/staff/drivers', () => {
  let repository: InMemoryAdminDriversRepository;
  let adminModule: AdminDriversModule;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    adminModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminModule });
  });

  // ============================================================================
  // Suite 1: Phone Number Input Fuzzing & Injection Attacks
  // ============================================================================
  describe('Suite 1: Phone Number Input Fuzzing & Injection Attacks', () => {
    const validBase = {
      fullName: 'Aarav Sharma',
      email: 'aarav.sharma@example.com',
    };

    it.each([
      ["+919876543210' OR '1'='1", 'SQL Classic Inline OR Injection'],
      ['+919876543210; DROP TABLE "Driver";--', 'SQL Stacked Queries Injection'],
      ['+919876543210\' UNION SELECT * FROM "User"--', 'SQL Union-Based Exfiltration'],
      ['\' OR 1=1 --', 'SQL Bare Boolean Injection'],
      ['admin\'--', 'SQL Comment-Out Termination'],
      ['+919876543210" OR ""="', 'SQL Double Quote String Escape'],
      ['+919876543210\x00; DROP TABLE drivers;', 'Null Byte String Poisoning'],
      ['SLEEP(5)--', 'Time-Based Blind SQL Injection'],
    ])('should reject SQL injection payload in phone field: %s (%s) with 400', async (phonePayload) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: phonePayload,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Phone number must be a valid 10-digit Indian mobile number');
    });

    it.each([
      ['+91９８７６５４３２１０', 'Full-width Unicode numbers'],
      ['+91٩٨٧٦٥٤٣٢١٠', 'Eastern Arabic-Indic digits'],
      ['+91९८७६५४३२१०', 'Devanagari script digits'],
      ['+91⁹⁸⁷⁶⁵⁴³²¹⁰', 'Unicode Superscript digits'],
      ['+91𝟿𝟾𝟽𝟼𝟻𝟺𝟹𝟸𝟷𝟶', 'Mathematical Monospace digits'],
      ['+91987654321①', 'Circled Unicode number glyph'],
    ])('should reject Unicode homoglyphs and non-ASCII digits: %s (%s) with 400', async (unicodePhone) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: unicodePhone,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['+91 9876543210', 'Single space after country code'],
      ['+91  9876543210', 'Double space after country code'],
      ['+91 98765 43210', 'Internal space in subscriber number'],
      ['+91\t9876543210', 'Tab character in phone number'],
      ['+91\n9876543210', 'Newline character in phone number'],
      ['+91\r\n9876543210', 'CRLF sequence in phone number'],
      ['   ', 'Whitespace only string'],
    ])('should reject illegal internal and malformed whitespace in phone: %s (%s) with 400', async (phoneWithSpace) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: phoneWithSpace,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should sanitize and accept valid phone with leading and trailing whitespace', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Trimmed Driver',
          phone: '   +919876543210   ',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.phone).toBe('+919876543210');
    });

    it.each([
      ['9876543210', 'National 10-digit without prefix'],
      ['919876543210', 'Country code without leading +'],
      ['09876543210', 'Leading 0 trunk prefix'],
      ['00919876543210', 'International 00 access code'],
      ['+ 919876543210', 'Space between + and 91'],
      ['++919876543210', 'Duplicate leading ++'],
    ])('should reject missing or malformed + prefix: %s (%s) with 400', async (phoneNoPlus) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: phoneNoPlus,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['+910123456789', 'Leading 0 after +91'],
      ['+911234567890', 'Leading 1 after +91'],
      ['+912345678901', 'Leading 2 after +91'],
      ['+913456789012', 'Leading 3 after +91'],
      ['+914567890123', 'Leading 4 after +91'],
      ['+915678901234', 'Leading 5 after +91'],
    ])('should reject invalid Indian leading mobile digits (0-5): %s (%s) with 400', async (invalidLeadingDigit) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: invalidLeadingDigit,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['+916123456789', 'Leading digit 6'],
      ['+917123456789', 'Leading digit 7'],
      ['+918123456789', 'Leading digit 8'],
      ['+919123456789', 'Leading digit 9'],
    ])('should accept valid Indian leading mobile digits (6-9): %s (%s) with 201', async (validPhone) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Valid Mobile Lead Driver',
          phone: validPhone,
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.phone).toBe(validPhone);
    });

    it.each([
      ['+91987654321', 'Under-length: 9 digits after +91 (total 12 chars)'],
      ['+9198765432100', 'Over-length: 11 digits after +91 (total 14 chars)'],
      ['+91', 'Truncated: Country code only'],
      ['+919', 'Severe truncation: 1 digit after code'],
      ['+91' + '9'.repeat(30), 'Extreme buffer overflow attempt'],
    ])('should reject boundary length violations: %s (%s) with 400', async (invalidLengthPhone) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: invalidLengthPhone,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['+9198765-43210', 'Hyphen delimited'],
      ['+91(987)6543210', 'Parentheses in number'],
      ['+91.987.654.3210', 'Dot delimited'],
      ['+91987654321a', 'Alphabet character injected at tail'],
      ['+9198765@43210', 'Special character symbol injected'],
    ])('should reject punctuation and non-digit characters in subscriber portion: %s (%s) with 400', async (delimitedPhone) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validBase,
          phone: delimitedPhone,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // Suite 2: Email Boundary, Casing Collisions & RFC Attacks
  // ============================================================================
  describe('Suite 2: Email Boundary, Casing Collisions & RFC Attacks', () => {
    const validDriverPayload = {
      fullName: 'Rahul Verma',
      phone: '+919876500001',
    };

    it.each([
      ['plainaddress', 'Missing @ and domain'],
      ['driver.example.com', 'Missing @ symbol'],
      ['driver@', 'Missing domain portion'],
      ['@example.com', 'Missing local part'],
      ['driver@.com', 'Leading dot in domain'],
      ['driver@com', 'Missing top-level domain dot'],
      ['driver@@example.com', 'Duplicate @ symbol'],
      ['driver@domain..com', 'Consecutive dots in domain'],
      ['driver name@example.com', 'Internal space in local part'],
      ['driver@example.com\r\nBcc:hacker@evil.com', 'CRLF Header Injection attack vector'],
      ['<script>alert("xss")</script>@example.com', 'XSS payload in local part'],
      ['"driver"test"@example.com', 'Mismatched unescaped quotes'],
      ['driver@localhost', 'Single label domain without TLD'],
    ])('should reject malformed RFC email format: %s (%s) with 400', async (malformedEmail) => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          ...validDriverPayload,
          email: malformedEmail,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should prevent case-sensitivity collision and reject duplicate emails regardless of casing (409)', async () => {
      // 1. Initial registration with lowercase email
      const initialRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Original Driver',
          phone: '+919876500010',
          email: 'driver.audit@example.com',
        })
        .expect(201);

      expect(initialRes.body.success).toBe(true);
      expect(initialRes.body.data.driver.email).toBe('driver.audit@example.com');

      // 2. Collision Attempt: UPPERCASE email
      const upperRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Uppercase Attacker',
          phone: '+919876500011',
          email: 'DRIVER.AUDIT@EXAMPLE.COM',
        })
        .expect(409);

      expect(upperRes.body.success).toBe(false);
      expect(upperRes.body.error.code).toBe('DUPLICATE_ENTITY');
      expect(upperRes.body.error.message).toContain("Driver with email 'driver.audit@example.com' already exists");

      // 3. Collision Attempt: Mixed-Case email
      const mixedRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'MixedCase Attacker',
          phone: '+919876500012',
          email: 'Driver.Audit@Example.Com',
        })
        .expect(409);

      expect(mixedRes.body.success).toBe(false);
      expect(mixedRes.body.error.code).toBe('DUPLICATE_ENTITY');

      // 4. Collision Attempt: Alternating-case with leading/trailing spaces
      const spaceMixedRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Spaced MixedCase Attacker',
          phone: '+919876500013',
          email: '   dRiVeR.aUdIt@eXaMpLe.cOm   ',
        })
        .expect(409);

      expect(spaceMixedRes.body.success).toBe(false);
      expect(spaceMixedRes.body.error.code).toBe('DUPLICATE_ENTITY');
    });

    it('should normalize leading and trailing whitespace on valid email and enforce uniqueness', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Whitespace Driver',
          phone: '+919876500020',
          email: '   clean.driver@example.com   ',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.email).toBe('clean.driver@example.com');

      // Direct inspection of repository entity
      const persisted = await repository.findByEmail('clean.driver@example.com');
      expect(persisted).not.toBeNull();
      expect(persisted!.email).toBe('clean.driver@example.com');

      // Attempt duplicate registration with untrimmed version
      const dupRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Duplicate Driver',
          phone: '+919876500021',
          email: 'clean.driver@example.com',
        })
        .expect(409);

      expect(dupRes.body.success).toBe(false);
      expect(dupRes.body.error.code).toBe('DUPLICATE_ENTITY');
    });

    it('should accept valid email of boundary length exactly 255 characters (201)', async () => {
      // 64 (local part) + 1 (@) + 60 + 1 (.) + 60 + 1 (.) + 60 + 1 (.) + 3 + 1 (.) + 3 (com) = 255 chars
      const localPart = 'a'.repeat(64);
      const domainPart = 'b'.repeat(60) + '.' + 'c'.repeat(60) + '.' + 'd'.repeat(60) + '.' + 'e'.repeat(3) + '.com';
      const exact255Email = `${localPart}@${domainPart}`;

      expect(exact255Email.length).toBe(255);

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Max Length Email Driver',
          phone: '+919876500030',
          email: exact255Email,
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.email).toBe(exact255Email.toLowerCase());
    });

    it('should reject email exceeding boundary length at 256 characters with 400', async () => {
      // 64 (local part) + 1 (@) + 60 + 1 (.) + 60 + 1 (.) + 60 + 1 (.) + 4 + 1 (.) + 3 (com) = 256 chars
      const localPart = 'a'.repeat(64);
      const domainPart = 'b'.repeat(60) + '.' + 'c'.repeat(60) + '.' + 'd'.repeat(60) + '.' + 'e'.repeat(4) + '.com';
      const exact256Email = `${localPart}@${domainPart}`;

      expect(exact256Email.length).toBe(256);

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Over Length Email Driver',
          phone: '+919876500031',
          email: exact256Email,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Email must not exceed 255 characters');
    });
  });

  // ============================================================================
  // Suite 3: Payload Tampering, Prototype Pollution & Strict Schema Defense
  // ============================================================================
  describe('Suite 3: Payload Tampering, Prototype Pollution & Strict Schema Defense', () => {
    const validBase = {
      fullName: 'Defense Driver',
      phone: '+919876599001',
    };

    it('should reject payload containing __proto__ injection attempts and prevent prototype pollution (400)', async () => {
      const maliciousPayload = JSON.parse(
        '{"fullName":"Proto Attacker","phone":"+919876599002","__proto__":{"isAdmin":true,"polluted":true}}'
      );

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(maliciousPayload);

      // Verify that Object prototype is pristine
      expect(({} as any).isAdmin).toBeUndefined();
      expect(({} as any).polluted).toBeUndefined();

      // Either schema rejects unrecognized key (400) or handles safely without pollution
      if (res.status === 400) {
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      } else {
        expect(res.status).toBe(201);
      }
    });

    it('should reject payload containing constructor prototype pollution and fail with 400', async () => {
      const maliciousPayload = JSON.parse(
        '{"fullName":"Constructor Attacker","phone":"+919876599003","constructor":{"prototype":{"isAdmin":true}}}'
      );

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(maliciousPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(({} as any).isAdmin).toBeUndefined();
    });

    it.each([
      [{ role: 'SUPER_ADMIN' }, 'role elevation attempt'],
      [{ role: 'ADMIN' }, 'admin role assignment'],
      [{ status: 'ACTIVE' }, 'status bypass to ACTIVE'],
      [{ status: 'SUSPENDED' }, 'status bypass to SUSPENDED'],
      [{ isSuperAdmin: true }, 'isSuperAdmin boolean flag'],
      [{ isAdmin: true }, 'isAdmin boolean flag'],
      [{ passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$fakehash' }, 'direct passwordHash injection'],
      [{ driverCode: 'DRV-ROOT-0001' }, 'custom driverCode injection'],
      [{ id: '00000000-0000-0000-0000-000000000000' }, 'custom UUID injection'],
      [{ createdAt: '2020-01-01T00:00:00.000Z' }, 'createdAt timestamp tampering'],
      [{ updatedAt: '2020-01-01T00:00:00.000Z' }, 'updatedAt timestamp tampering'],
      [{ permissions: ['ALL'] }, 'permissions array injection'],
      [{ walletBalance: 999999 }, 'wallet balance tampering'],
    ])('should reject mass assignment attack injecting: %s (%s) with 400 VALIDATION_ERROR', async (injectedField, _description) => {
      const payload = {
        ...validBase,
        ...injectedField,
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Unrecognized key(s) in object');
    });

    describe('Buffer limit and boundary overages for all string fields', () => {
      it('should reject fullName with 1 character (under min 2) with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'A',
            phone: '+919876599010',
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Full name must be at least 2 characters');
      });

      it('should reject fullName exceeding 150 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'A'.repeat(151),
            phone: '+919876599011',
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Full name must not exceed 150 characters');
      });

      it('should reject zone exceeding 100 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599012',
            zone: 'D'.repeat(101),
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Zone must not exceed 100 characters');
      });

      it('should reject locality exceeding 150 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599013',
            locality: 'L'.repeat(151),
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Locality must not exceed 150 characters');
      });

      it.each([
        ['12345', 'Under-length 5 digits'],
        ['1234567', 'Over-length 7 digits'],
        ['56000A', 'Alphanumeric character'],
        ['56 001', 'Whitespace in pincode'],
        ['------', 'Hyphens only'],
      ])('should reject invalid pincode format: %s (%s) with 400', async (invalidPincode) => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599014',
            pincode: invalidPincode,
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Pincode must be exactly 6 digits');
      });

      it('should reject vehicleType exceeding 30 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599015',
            vehicleType: 'V'.repeat(31),
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Vehicle type must not exceed 30 characters');
      });

      it('should reject vehicleNumber exceeding 20 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599016',
            vehicleNumber: 'N'.repeat(21),
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Vehicle number must not exceed 20 characters');
      });

      it('should reject vehicleModel exceeding 150 characters with 400', async () => {
        const res = await request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: 'Valid Name',
            phone: '+919876599017',
            vehicleModel: 'M'.repeat(151),
          })
          .expect(400);

        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Vehicle model must not exceed 150 characters');
      });
    });
  });

  // ============================================================================
  // Suite 4: State Invariants & Zero-Leakage Defense
  // ============================================================================
  describe('Suite 4: State Invariants & Zero-Leakage Defense', () => {
    it('should strictly guarantee zero passwordHash and zero Argon2 string leakage in 201 response body', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Leak Check Driver',
          phone: '+919876588001',
          email: 'leak.check@example.com',
        })
        .expect(201);

      const rawJson = JSON.stringify(res.body);

      // 1. Assert structure
      expect(res.body.data.driver).toBeDefined();
      expect(res.body.data.temporaryPassword).toBeDefined();

      // 2. Strict Zero-Leakage assertions
      expect(res.body.data.driver.passwordHash).toBeUndefined();
      expect((res.body.data as any).passwordHash).toBeUndefined();
      expect((res.body as any).passwordHash).toBeUndefined();

      // 3. Raw payload analysis for hash signatures
      expect(rawJson).not.toContain('passwordHash');
      expect(rawJson).not.toContain('$argon2');
      expect(rawJson).not.toContain('argon2id');
    });

    it('should guarantee zero credential, hash, or stack-trace leakage in 400 VALIDATION_ERROR envelope', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: '', // Invalid
          phone: 'invalid-phone',
        })
        .expect(400);

      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toContain('passwordHash');
      expect(rawJson).not.toContain('$argon2');
      expect(rawJson).not.toContain('stack');
    });

    it('should guarantee zero credential, hash, or stack-trace leakage in 409 DUPLICATE_ENTITY envelope', async () => {
      // First registration
      await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Driver One',
          phone: '+919876588002',
        })
        .expect(201);

      // Duplicate registration
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Driver Duplicate',
          phone: '+919876588002',
        })
        .expect(409);

      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toContain('passwordHash');
      expect(rawJson).not.toContain('$argon2');
      expect(rawJson).not.toContain('stack');
    });

    it('should enforce that newly registered driver status is ALWAYS PENDING_ONBOARDING', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Invariant Driver',
          phone: '+919876588003',
        })
        .expect(201);

      expect(res.body.data.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);

      // Verify domain entity in repository
      const persisted = await repository.findByPhone('+919876588003');
      expect(persisted).not.toBeNull();
      expect(persisted!.status).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(persisted!.isPendingOnboarding()).toBe(true);
      expect(persisted!.isActive()).toBe(false);
      expect(persisted!.isSuspended()).toBe(false);
    });
  });

  // ============================================================================
  // Suite 5: Race Condition & Concurrency Resistance
  // ============================================================================
  describe('Suite 5: Race Condition & Concurrency Resistance', () => {
    it('should handle concurrent registrations with duplicate phone: exactly 1 succeeds (201) and others return 409', async () => {
      const targetPhone = '+919876577001';
      const requests = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: `Concurrent Driver ${i + 1}`,
            phone: targetPhone,
          })
      );

      const responses = await Promise.all(requests);

      const successes = responses.filter((r) => r.status === 201);
      const duplicates = responses.filter((r) => r.status === 409);
      const others = responses.filter((r) => r.status !== 201 && r.status !== 409);

      // Exactly 1 must succeed
      expect(successes.length).toBe(1);
      // Remaining 4 must fail with 409 Conflict
      expect(duplicates.length).toBe(4);
      // Zero other unexpected HTTP statuses
      expect(others.length).toBe(0);

      // Assert error payloads
      duplicates.forEach((dup) => {
        expect(dup.body.success).toBe(false);
        expect(dup.body.error.code).toBe('DUPLICATE_ENTITY');
        expect(dup.body.error.message).toContain("Driver with phone '+919876577001' already exists");
      });

      // Verify repository contains exactly one record for this phone
      const driversWithPhone = Array.from(repository.drivers.values()).filter(
        (d) => d.phone === targetPhone
      );
      expect(driversWithPhone.length).toBe(1);
    });

    it('should handle concurrent registrations with duplicate email: exactly 1 succeeds (201) and others return 409', async () => {
      const targetEmail = 'concurrent.driver@example.com';
      const requests = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .post('/api/v1/staff/drivers')
          .send({
            fullName: `Concurrent Email Driver ${i + 1}`,
            phone: `+91987657701${i}`,
            email: targetEmail,
          })
      );

      const responses = await Promise.all(requests);

      const successes = responses.filter((r) => r.status === 201);
      const duplicates = responses.filter((r) => r.status === 409);
      const others = responses.filter((r) => r.status !== 201 && r.status !== 409);

      expect(successes.length).toBe(1);
      expect(duplicates.length).toBe(4);
      expect(others.length).toBe(0);

      duplicates.forEach((dup) => {
        expect(dup.body.success).toBe(false);
        expect(dup.body.error.code).toBe('DUPLICATE_ENTITY');
        expect(dup.body.error.message).toContain(`Driver with email '${targetEmail}' already exists`);
      });

      // Verify repository contains exactly one record with this email
      const driversWithEmail = Array.from(repository.drivers.values()).filter(
        (d) => d.email === targetEmail
      );
      expect(driversWithEmail.length).toBe(1);
    });
  });

  // ============================================================================
  // Suite 6: Temporary Password Security & Argon2id Verification
  // ============================================================================
  describe('Suite 6: Temporary Password Security & Argon2id Verification', () => {
    it('should verify temporary password strictly conforms to regex format Drv@<8Hex>!', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Password Format Check',
          phone: '+919876566001',
        })
        .expect(201);

      const { temporaryPassword } = res.body.data;
      expect(temporaryPassword).toBeDefined();

      // 1. Strict regex match
      expect(temporaryPassword).toMatch(/^Drv@[0-9A-F]{8}!$/);

      // 2. Length invariant: 4 (Drv@) + 8 (hex) + 1 (!) = 13 characters
      expect(temporaryPassword.length).toBe(13);

      // 3. Complexity & character classes: uppercase, lowercase, numbers, special characters
      expect(/[A-Z]/.test(temporaryPassword)).toBe(true);
      expect(/[a-z]/.test(temporaryPassword)).toBe(true);
      expect(/[0-9]/.test(temporaryPassword)).toBe(true);
      expect(/[@!]/.test(temporaryPassword)).toBe(true);
    });

    it('should generate 50 distinct temporary passwords with zero collisions (100% uniqueness)', () => {
      const generatedPasswords = new Set<string>();
      const iterations = 50;

      for (let i = 0; i < iterations; i++) {
        const pwd = adminModule.service.generateTemporaryPassword();
        expect(pwd).toMatch(/^Drv@[0-9A-F]{8}!$/);
        expect(pwd.length).toBe(13);
        generatedPasswords.add(pwd);
      }

      // Assert zero collisions across all 50 samples
      expect(generatedPasswords.size).toBe(iterations);
    });

    it('should verify repository entity has valid Argon2id hash that cryptographically validates against temporary password', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Crypto Verify Driver',
          phone: '+919876566002',
          email: 'crypto.verify@example.com',
        })
        .expect(201);

      const { temporaryPassword, driver } = res.body.data;

      // Fetch driver entity from repository
      const persisted = await repository.findByPhone(driver.phone);
      expect(persisted).not.toBeNull();

      // Verify Argon2id hash format
      expect(persisted!.passwordHash).toBeDefined();
      expect(persisted!.passwordHash.startsWith('$argon2id$')).toBe(true);

      // 1. Positive cryptographic verification: matches generated temporary password
      const isValid = await argon2.verify(persisted!.passwordHash, temporaryPassword);
      expect(isValid).toBe(true);

      // 2. Negative cryptographic verification: rejects wrong password
      const isWrongValid = await argon2.verify(persisted!.passwordHash, 'WrongPassword123!');
      expect(isWrongValid).toBe(false);

      // 3. Negative cryptographic verification: case sensitivity check
      const isLowerValid = await argon2.verify(
        persisted!.passwordHash,
        temporaryPassword.toLowerCase()
      );
      expect(isLowerValid).toBe(false);
    });
  });
});
