/**
 * ==============================================================================
 * Adversarial QA & Penetration Attack Test Suite for ADM-011 (US-023)
 * Driver Directory Search, Multi-Filter & Pagination Desk (GET /api/v1/admin/drivers)
 *
 * File: tests/integration/admin-drivers.directory.adversarial.test.ts
 *
 * Comprehensive Offensive Security & Robustness Verification:
 *  - Suite 1: Query Parameter Boundary & Type Confusion Fuzzing
 *  - Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings
 *  - Suite 3: Parameter Tampering & Mass Assignment Guard (.strict() Enforcement)
 *  - Suite 4: Filter Combinatorics, Extreme Empty State & Sorting Robustness
 *  - Suite 5: Deep Credential Leakage & Information Disclosure Audit
 *  - Suite 6: Express Route Precedence & Collisions Invariant
 *  - Suite 7: High-Volume Slicing & Pagination Math Boundary
 *
 * Adheres strictly to GEMINI.md Operating Standard & OWASP ASVS v4.0.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule, AdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  REQUIRED_KYC_SLOTS,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Adversarial QA & Penetration Attacks: GET /api/v1/admin/drivers (ADM-011 / US-023)', () => {
  let repository: InMemoryAdminDriversRepository;
  let adminModule: AdminDriversModule;
  let app: ReturnType<typeof createApp>;
  const allowTestAdmin: RequestHandler = (_req, _res, next) => next();

  const createDriverFixture = (props: Partial<AdminDriverEntity> = {}): AdminDriverEntity => {
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const driver = new AdminDriverEntity({
      id: props.id || randomUUID(),
      driverCode: props.driverCode || `DRV-ADV-${randomSuffix}`,
      fullName: props.fullName || 'Adversarial Test Driver',
      email: props.email ?? `adv.driver.${randomSuffix.toLowerCase()}@example.com`,
      phone: props.phone || `+91987${Math.floor(1000000 + Math.random() * 9000000)}`,
      passwordHash: props.passwordHash || 'argon2id$v=19$m=65536,t=3,p=4$super_confidential_argon2_hash',
      status: props.status || DriverStatus.ACTIVE,
      district: props.district ?? 'Ernakulam',
      pincode: props.pincode ?? '682001',
      locality: props.locality ?? 'Panampilly Nagar',
      vehicleType: props.vehicleType ?? 'Tata Ace',
      vehicleNumber: props.vehicleNumber ?? `KL07AZ${Math.floor(1000 + Math.random() * 9000)}`,
      vehicleModel: props.vehicleModel ?? 'Tata Ace Gold BS6',
      createdAt: props.createdAt || new Date(),
      updatedAt: props.updatedAt || new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.APPROVED
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) => {
      const doc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId,
        documentType: slot.documentType,
        side: slot.side,
        objectKey: `kyc/${driverId}/${slot.documentType}_${slot.side}.jpg`,
        originalFileName: `${slot.documentType}_${slot.side}.jpg`,
        contentType: 'image/jpeg',
        sizeBytes: 102400,
        status,
        submittedAt: new Date(),
        reviewedAt: status === DriverDocumentStatus.APPROVED ? new Date() : null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(doc);
      return doc;
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    adminModule = createAdminDriversModule(repository, allowTestAdmin);
    app = createApp({ customAdminDriversModule: adminModule });
  });

  // ============================================================================
  // Suite 1: Query Parameter Boundary & Type Confusion Fuzzing
  // ============================================================================
  describe('Suite 1: Query Parameter Boundary & Type Confusion Fuzzing', () => {
    it.each([
      ['1.5', 'Floating point page number (1.5)'],
      ['0.1', 'Sub-unit floating point page number (0.1)'],
      ['3.14159', 'Pi floating point page number'],
      ['10.99', 'Two-decimal floating point page number'],
    ])('should reject floating point page (%s - %s) with 400 VALIDATION_ERROR', async (pageVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?page=${pageVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request query parameters validation failed.');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'page',
            message: 'Page must be an integer',
          }),
        ])
      );
    });

    it.each([
      ['0.5', 'Sub-unit floating point limit (0.5)'],
      ['10.5', 'Mid-range floating point limit (10.5)'],
      ['99.99', 'Near-max floating point limit (99.99)'],
    ])('should reject floating point limit (%s - %s) with 400 VALIDATION_ERROR', async (limitVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?limit=${limitVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request query parameters validation failed.');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'limit',
            message: 'Limit must be an integer',
          }),
        ])
      );
    });

    it.each([
      ['0', 'Zero page (0)'],
      ['-1', 'Negative page (-1)'],
      ['-99', 'Large negative page (-99)'],
      ['-2147483648', 'Integer minimum negative page'],
    ])('should reject zero or negative page (%s - %s) with 400 VALIDATION_ERROR', async (pageVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?page=${pageVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'page',
            message: 'Page must be greater than 0',
          }),
        ])
      );
    });

    it.each([
      ['0', 'Zero limit (0)'],
      ['-1', 'Negative limit (-1)'],
      ['-50', 'Large negative limit (-50)'],
    ])('should reject zero or negative limit (%s - %s) with 400 VALIDATION_ERROR', async (limitVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?limit=${limitVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'limit',
            message: 'Limit must be at least 1',
          }),
        ])
      );
    });

    it.each([
      ['101', 'Limit just over upper bound (101)'],
      ['500', 'Substantially oversized limit (500)'],
      ['999999', 'Massive DOS limit attempt (999999)'],
    ])('should reject limit > 100 (%s - %s) with 400 VALIDATION_ERROR', async (limitVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?limit=${limitVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'limit',
            message: 'Limit cannot exceed 100',
          }),
        ])
      );
    });

    it('should safely return 200 OK with empty drivers array for astronomical page=999999999999999', async () => {
      createDriverFixture({ fullName: 'Driver Alpha' });
      createDriverFixture({ fullName: 'Driver Beta' });

      const res = await request(app)
        .get('/api/v1/admin/drivers?page=999999999999999&limit=10')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.drivers).toEqual([]);
      expect(res.body.data.pagination).toEqual({
        page: 999999999999999,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: true,
      });
    });

    it.each([
      ['page', 'abc', 'Alphabetic string for page'],
      ['page', 'NaN', 'NaN literal for page'],
      ['page', 'Infinity', 'Infinity literal for page'],
      ['page', '-Infinity', '-Infinity literal for page'],
      ['page', 'true', 'Boolean string for page'],
      ['page', 'null', 'Null string for page'],
      ['limit', 'xyz', 'Alphabetic string for limit'],
      ['limit', 'NaN', 'NaN literal for limit'],
      ['limit', 'Infinity', 'Infinity literal for limit'],
      ['limit', 'false', 'Boolean string for limit'],
    ])('should reject non-numeric string for %s (%s - %s) with 400 VALIDATION_ERROR', async (param, val) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?${param}=${val}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request query parameters validation failed.');
    });

    it('should reject or safely handle repeated array query parameters with 400 VALIDATION_ERROR', async () => {
      // Repeated ?page=1&page=2 parses as ['1', '2'] which fails number coercion
      const pageRes = await request(app)
        .get('/api/v1/admin/drivers?page=1&page=2')
        .expect(400);
      expect(pageRes.body.error.code).toBe('VALIDATION_ERROR');

      // Repeated ?limit=10&limit=20
      const limitRes = await request(app)
        .get('/api/v1/admin/drivers?limit=10&limit=20')
        .expect(400);
      expect(limitRes.body.error.code).toBe('VALIDATION_ERROR');

      // Repeated ?status=ACTIVE&status=SUSPENDED parses as array which fails nativeEnum
      const statusRes = await request(app)
        .get('/api/v1/admin/drivers?status=ACTIVE&status=SUSPENDED')
        .expect(400);
      expect(statusRes.body.error.code).toBe('VALIDATION_ERROR');

      // Repeated ?sortBy=fullName&sortBy=createdAt
      const sortRes = await request(app)
        .get('/api/v1/admin/drivers?sortBy=fullName&sortBy=createdAt')
        .expect(400);
      expect(sortRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings
  // ============================================================================
  describe('Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings', () => {
    beforeEach(() => {
      createDriverFixture({
        fullName: 'Vikram Merchant',
        district: 'Ernakulam',
        vehicleType: 'Tata Ace',
      });
      createDriverFixture({
        fullName: 'Ananya Roy',
        district: 'Thrissur',
        vehicleType: 'Mahindra Bolero Maxi',
      });
    });

    it.each([
      ["' OR '1'='1", 'SQL Classic Inline OR Injection'],
      ["'; DROP TABLE \"Driver\";--", 'SQL Stacked Queries Injection'],
      ["' UNION SELECT id, password_hash, email FROM \"Driver\"--", 'SQL Union-Based Exfiltration'],
      ["1' ORDER BY 1--", 'SQL Order By Injection'],
      ["admin'--", 'SQL Comment-Out Termination'],
      ['" OR ""="', 'SQL Double Quote String Escape'],
      ['SLEEP(5)--', 'Time-Based Blind SQL Injection'],
      ['BENCHMARK(5000000,MD5(1))', 'MySQL Benchmark DOS Payload'],
      ["' OR pg_sleep(5)--", 'Postgres Sleep Blind Injection'],
    ])('should safely neutralize SQL injection payload in search filter: %s (%s) without 500 or SQL leakage', async (sqlPayload) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?search=${encodeURIComponent(sqlPayload)}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.drivers).toEqual([]);
      expect(res.body.data.pagination.total).toBe(0);
      expect(res.text).not.toContain('syntax error');
      expect(res.text).not.toContain('prisma');
      expect(res.text).not.toContain('SELECT');
    });

    it.each([
      ['../../../../etc/passwd', 'Linux passwd file traversal'],
      ['..\\..\\windows\\system32\\cmd.exe', 'Windows System32 traversal'],
      ['/etc/shadow', 'Root shadow file traversal'],
      ['....//....//....//etc/passwd', 'Double slash traversal attempt'],
      ['%2e%2e%2f%2e%2e%2f', 'URL encoded directory traversal'],
    ])('should safely handle path traversal payload: %s (%s) without file system error or 500', async (pathPayload) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?district=${encodeURIComponent(pathPayload)}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.drivers).toEqual([]);
      expect(res.body.data.pagination.total).toBe(0);
    });

    it.each([
      ["<script>alert('xss')</script>", 'Classic script tag injection'],
      ['<img src=x onerror=alert(1)>', 'Image onerror event handler XSS'],
      ['<svg/onload=alert(1)>', 'SVG onload event handler XSS'],
      ['javascript:alert(document.cookie)', 'JavaScript pseudo-protocol injection'],
      ['"><script src="https://evil.com/hook.js"></script>', 'Breaking out of double quote attribute'],
    ])('should safely encode and neutralize XSS payload in search: %s (%s)', async (xssPayload) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?search=${encodeURIComponent(xssPayload)}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.drivers).toEqual([]);
      expect(res.headers['content-type']).toMatch(/application\/json/);
    });

    it('should match special regex / meta-characters in district and vehicleType strictly literally', async () => {
      createDriverFixture({
        fullName: 'Literal Regex Driver',
        district: 'Kozhikode (Special Zone)',
        vehicleType: 'Auto [LPG-4S]',
      });

      // Wildcard regex .* should NOT match all drivers
      const wildcardRes = await request(app)
        .get('/api/v1/admin/drivers?district=.*')
        .expect(200);
      expect(wildcardRes.body.data.drivers.length).toBe(0);

      // Anchored regex ^Ernakulam$ should NOT match Ernakulam
      const anchorRes = await request(app)
        .get('/api/v1/admin/drivers?district=^Ernakulam$')
        .expect(200);
      expect(anchorRes.body.data.drivers.length).toBe(0);

      // Regex character classes [a-z]+ should NOT match
      const classRes = await request(app)
        .get('/api/v1/admin/drivers?vehicleType=[a-z]+')
        .expect(200);
      expect(classRes.body.data.drivers.length).toBe(0);

      // Exact literal string containing parentheses should match strictly
      const literalDistRes = await request(app)
        .get('/api/v1/admin/drivers?district=Kozhikode%20(Special%20Zone)')
        .expect(200);
      expect(literalDistRes.body.data.drivers.length).toBe(1);
      expect(literalDistRes.body.data.drivers[0].fullName).toBe('Literal Regex Driver');

      // Exact literal string containing brackets should match strictly
      const literalVehRes = await request(app)
        .get('/api/v1/admin/drivers?vehicleType=Auto%20[LPG-4S]')
        .expect(200);
      expect(literalVehRes.body.data.drivers.length).toBe(1);
      expect(literalVehRes.body.data.drivers[0].fullName).toBe('Literal Regex Driver');
    });

    it('should enforce length boundary limits on search, district, and vehicleType filters', async () => {
      // search: 100 characters max
      const search100 = 'A'.repeat(100);
      await request(app)
        .get(`/api/v1/admin/drivers?search=${search100}`)
        .expect(200);

      const search101 = 'A'.repeat(101);
      const searchRes101 = await request(app)
        .get(`/api/v1/admin/drivers?search=${search101}`)
        .expect(400);
      expect(searchRes101.body.error.code).toBe('VALIDATION_ERROR');
      expect(searchRes101.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'search',
            message: 'Search term must not exceed 100 characters',
          }),
        ])
      );

      // district: 100 characters max
      const district101 = 'D'.repeat(101);
      const distRes101 = await request(app)
        .get(`/api/v1/admin/drivers?district=${district101}`)
        .expect(400);
      expect(distRes101.body.error.code).toBe('VALIDATION_ERROR');

      // vehicleType: 50 characters max
      const vehicleType51 = 'V'.repeat(51);
      const vehRes51 = await request(app)
        .get(`/api/v1/admin/drivers?vehicleType=${vehicleType51}`)
        .expect(400);
      expect(vehRes51.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // Suite 3: Parameter Tampering & Mass Assignment Guard (.strict() Enforcement)
  // ============================================================================
  describe('Suite 3: Parameter Tampering & Mass Assignment Guard (.strict() Enforcement)', () => {
    it.each([
      ['isAdmin', 'true', 'Privilege escalation bypass attempt'],
      ['role', 'SUPERADMIN', 'Role injection tampering'],
      ['bypass', '1', 'Security guard bypass flag'],
      ['passwordHash', 'injected_hash', 'Mass assignment passwordHash injection'],
      ['token', 'fake_token', 'Session token injection'],
      ['where[id]', '00000000-0000-0000-0000-000000000000', 'Prisma ORM where clause tampering'],
      ['select', 'passwordHash', 'Field extraction tampering'],
      ['include', 'trips', 'Prisma relation exfiltration tampering'],
      ['maliciousParam', 'exploit', 'Arbitrary unrecognized query parameter'],
    ])('should reject unrecognized query parameter ?%s=%s with 400 VALIDATION_ERROR due to .strict()', async (paramKey, paramVal) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?${paramKey}=${paramVal}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request query parameters validation failed.');
      expect(res.body.stack).toBeUndefined();
    });

    it('should neutralize and reject prototype pollution attack in query string without polluting Object.prototype', async () => {
      const res = await request(app)
        .get('/api/v1/admin/drivers?__proto__[polluted]=true&constructor[prototype][polluted]=true')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');

      // Verify Object prototype remains strictly unpolluted
      expect(({} as any).polluted).toBeUndefined();
      expect(Object.prototype.hasOwnProperty('polluted')).toBe(false);
    });
  });

  // ============================================================================
  // Suite 4: Filter Combinatorics, Extreme Empty State & Sorting Robustness
  // ============================================================================
  describe('Suite 4: Filter Combinatorics, Extreme Empty State & Sorting Robustness', () => {
    beforeEach(() => {
      createDriverFixture({
        fullName: 'Aarav Nair',
        driverCode: 'DRV-100',
        status: DriverStatus.ACTIVE,
        district: 'Ernakulam',
        vehicleType: 'Tata Ace',
        createdAt: new Date('2026-01-01T10:00:00Z'),
        updatedAt: new Date('2026-03-01T10:00:00Z'),
      });
      createDriverFixture({
        fullName: 'Deepak Pillai',
        driverCode: 'DRV-200',
        status: DriverStatus.SUSPENDED,
        district: 'Kozhikode',
        vehicleType: 'Mahindra Bolero',
        createdAt: new Date('2026-01-02T10:00:00Z'),
        updatedAt: new Date('2026-01-01T10:00:00Z'),
      });
      createDriverFixture({
        fullName: 'Zara Thomas',
        driverCode: 'DRV-300',
        status: DriverStatus.PENDING_ONBOARDING,
        district: 'Kottayam',
        vehicleType: 'Auto',
        createdAt: new Date('2026-01-03T10:00:00Z'),
        updatedAt: new Date('2026-02-01T10:00:00Z'),
      });
    });

    it.each([
      ['INVALID_STATUS', 'Non-existent status value'],
      ['DELETED', 'Deleted status attempt'],
      ['active', 'Lowercase valid enum value (must be UPPERCASE)'],
      ['suspended', 'Lowercase suspended enum value'],
      ['123', 'Numeric status value'],
    ])('should reject invalid status enum (?status=%s - %s) with 400 VALIDATION_ERROR', async (invalidStatus) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?status=${invalidStatus}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'status',
            message: 'Invalid status filter. Must be one of ALL, PENDING_ONBOARDING, PENDING_REVIEW, ACTIVE, SUSPENDED',
          }),
        ])
      );
    });

    it.each([
      ['ascending', 'Invalid sortOrder variant "ascending"'],
      ['descending', 'Invalid sortOrder variant "descending"'],
      ['DESC', 'Uppercase sortOrder (must be lowercase desc)'],
      ['ASC', 'Uppercase sortOrder (must be lowercase asc)'],
      ['1', 'Numeric sortOrder'],
      ['none', 'Invalid sortOrder keyword'],
    ])('should reject invalid sortOrder (?sortOrder=%s - %s) with 400 VALIDATION_ERROR', async (invalidSortOrder) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?sortOrder=${invalidSortOrder}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'sortOrder',
            message: 'SortOrder must be either asc or desc',
          }),
        ])
      );
    });

    it.each([
      ['passwordHash', 'Sensitive column sorting attempt'],
      ['email', 'Non-sortable column email'],
      ['id', 'UUID column sorting attempt'],
      ['phone', 'Non-sortable column phone'],
      ['pincode', 'Non-sortable column pincode'],
      ['role', 'Non-existent column role'],
      ['__proto__', 'Prototype pollution sorting attempt'],
    ])('should reject invalid sortBy (?sortBy=%s - %s) with 400 VALIDATION_ERROR', async (invalidSortBy) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?sortBy=${invalidSortBy}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'sortBy',
            message: 'SortBy must be one of createdAt, updatedAt, fullName, driverCode, status',
          }),
        ])
      );
    });

    it.each([
      ['fullName', 'asc', ['Aarav Nair', 'Deepak Pillai', 'Zara Thomas']],
      ['fullName', 'desc', ['Zara Thomas', 'Deepak Pillai', 'Aarav Nair']],
      ['driverCode', 'asc', ['DRV-100', 'DRV-200', 'DRV-300']],
      ['driverCode', 'desc', ['DRV-300', 'DRV-200', 'DRV-100']],
      ['createdAt', 'asc', ['DRV-100', 'DRV-200', 'DRV-300']],
      ['createdAt', 'desc', ['DRV-300', 'DRV-200', 'DRV-100']],
      ['updatedAt', 'asc', ['DRV-200', 'DRV-300', 'DRV-100']],
      ['updatedAt', 'desc', ['DRV-100', 'DRV-300', 'DRV-200']],
      ['status', 'asc', [DriverStatus.ACTIVE, DriverStatus.PENDING_ONBOARDING, DriverStatus.SUSPENDED]],
      ['status', 'desc', [DriverStatus.SUSPENDED, DriverStatus.PENDING_ONBOARDING, DriverStatus.ACTIVE]],
    ])('should correctly sort by %s in %s order', async (sortBy, sortOrder, expectedIdentifiers) => {
      const res = await request(app)
        .get(`/api/v1/admin/drivers?sortBy=${sortBy}&sortOrder=${sortOrder}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.drivers.length).toBe(3);

      const actualIdentifiers = res.body.data.drivers.map((d: any) =>
        sortBy === 'fullName' ? d.fullName : sortBy === 'status' ? d.status : d.driverCode
      );
      expect(actualIdentifiers).toEqual(expectedIdentifiers);
    });

    it('should verify case-insensitivity on vehicleType, district, and search query filters', async () => {
      // 1. vehicleType case-insensitivity: 'tata ace' and 'TATA ACE'
      const lowerVeh = await request(app)
        .get('/api/v1/admin/drivers?vehicleType=tata%20ace')
        .expect(200);
      expect(lowerVeh.body.data.drivers.length).toBe(1);
      expect(lowerVeh.body.data.drivers[0].fullName).toBe('Aarav Nair');

      const upperVeh = await request(app)
        .get('/api/v1/admin/drivers?vehicleType=TATA%20ACE')
        .expect(200);
      expect(upperVeh.body.data.drivers.length).toBe(1);
      expect(upperVeh.body.data.drivers[0].fullName).toBe('Aarav Nair');

      // 2. district case-insensitivity: 'kozhikode' and 'KOZHIKODE'
      const lowerDist = await request(app)
        .get('/api/v1/admin/drivers?district=kozhikode')
        .expect(200);
      expect(lowerDist.body.data.drivers.length).toBe(1);
      expect(lowerDist.body.data.drivers[0].fullName).toBe('Deepak Pillai');

      const upperDist = await request(app)
        .get('/api/v1/admin/drivers?district=KOZHIKODE')
        .expect(200);
      expect(upperDist.body.data.drivers.length).toBe(1);
      expect(upperDist.body.data.drivers[0].fullName).toBe('Deepak Pillai');

      // 3. search case-insensitivity: 'zara' and 'THOMAS'
      const lowerSearch = await request(app)
        .get('/api/v1/admin/drivers?search=zara')
        .expect(200);
      expect(lowerSearch.body.data.drivers.length).toBe(1);
      expect(lowerSearch.body.data.drivers[0].fullName).toBe('Zara Thomas');

      const upperSearch = await request(app)
        .get('/api/v1/admin/drivers?search=THOMAS')
        .expect(200);
      expect(upperSearch.body.data.drivers.length).toBe(1);
      expect(upperSearch.body.data.drivers[0].fullName).toBe('Zara Thomas');
    });

    it('should correctly handle whitespace trimming and whitespace-only queries', async () => {
      // Padded search string '  Aarav  ' should match 'Aarav Nair'
      const searchRes = await request(app)
        .get('/api/v1/admin/drivers?search=%20%20Aarav%20%20')
        .expect(200);
      expect(searchRes.body.data.drivers.length).toBe(1);
      expect(searchRes.body.data.drivers[0].fullName).toBe('Aarav Nair');

      // Padded vehicleType string '  Tata Ace  ' should match
      const vehRes = await request(app)
        .get('/api/v1/admin/drivers?vehicleType=%20%20Tata%20Ace%20%20')
        .expect(200);
      expect(vehRes.body.data.drivers.length).toBe(1);
      expect(vehRes.body.data.drivers[0].fullName).toBe('Aarav Nair');

      // Padded district string '  Ernakulam  ' should match
      const distRes = await request(app)
        .get('/api/v1/admin/drivers?district=%20%20Ernakulam%20%20')
        .expect(200);
      expect(distRes.body.data.drivers.length).toBe(1);
      expect(distRes.body.data.drivers[0].fullName).toBe('Aarav Nair');

      // Whitespace-only search '?search=%20%20%20' should be trimmed to undefined and return all 3 drivers
      const emptySearchRes = await request(app)
        .get('/api/v1/admin/drivers?search=%20%20%20%20')
        .expect(200);
      expect(emptySearchRes.body.data.drivers.length).toBe(3);
    });

    it('should return 200 OK with total: 0 and totalPages: 0 on extreme empty state (zero seeded drivers)', async () => {
      const freshRepo = new InMemoryAdminDriversRepository();
      const freshModule = createAdminDriversModule(freshRepo, allowTestAdmin);
      const freshApp = createApp({ customAdminDriversModule: freshModule });

      const res = await request(freshApp)
        .get('/api/v1/admin/drivers')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.data.drivers).toEqual([]);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });
  });

  // ============================================================================
  // Suite 5: Deep Credential Leakage & Information Disclosure Audit
  // ============================================================================
  describe('Suite 5: Deep Credential Leakage & Information Disclosure Audit', () => {
    it('should strictly never leak passwordHash, $argon2, tokenHash, or internal secrets across all responses', async () => {
      const driver = createDriverFixture({
        fullName: 'Sensitive Driver',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$leak_test_argon2_hash_value',
      });
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // 1. Audit full directory list
      const listRes = await request(app)
        .get('/api/v1/admin/drivers')
        .expect(200);

      const rawJson = JSON.stringify(listRes.body);
      expect(rawJson).not.toContain('passwordHash');
      expect(rawJson).not.toContain('leak_test_argon2_hash_value');
      expect(rawJson).not.toContain('$argon2');
      expect(rawJson).not.toContain('tokenHash');
      expect(rawJson).not.toContain('refreshToken');
      expect(rawJson).not.toContain('sessionToken');
      expect(listRes.body.stack).toBeUndefined();

      // 2. Audit exact item key shape
      const item = listRes.body.data.drivers[0];
      expect(item.passwordHash).toBeUndefined();
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('driverCode');
      expect(item).toHaveProperty('fullName');
      expect(item).toHaveProperty('phone');
      expect(item).toHaveProperty('email');
      expect(item).toHaveProperty('status');
      expect(item).toHaveProperty('district');
      expect(item).toHaveProperty('pincode');
      expect(item).toHaveProperty('locality');
      expect(item).toHaveProperty('vehicleType');
      expect(item).toHaveProperty('vehicleNumber');
      expect(item).toHaveProperty('vehicleModel');
      expect(item).toHaveProperty('createdAt');
      expect(item).toHaveProperty('updatedAt');
      expect(item).toHaveProperty('kycSummary');
      expect(item).toHaveProperty('fleetStats');

      // KYC summary shape verification
      expect(item.kycSummary).toEqual({
        totalRequired: 6,
        approvedCount: 6,
        isFullyCompliant: true,
      });

      // Fleet stats shape verification
      expect(item.fleetStats).toEqual({
        hasOngoingTrip: false,
        activeTripsCount: 0,
        completedTripsCount: 0,
      });

      // 3. Audit 400 validation error response for stack trace or internal path leaks
      const errRes = await request(app)
        .get('/api/v1/admin/drivers?page=invalid')
        .expect(400);

      const errJson = JSON.stringify(errRes.body);
      expect(errJson).not.toContain('node_modules');
      expect(errJson).not.toContain('src/modules');
      expect(errRes.body.stack).toBeUndefined();
    });
  });

  // ============================================================================
  // Suite 6: Express Route Precedence & Collisions Invariant
  // ============================================================================
  describe('Suite 6: Express Route Precedence & Collisions Invariant', () => {
    it('should verify GET /api/v1/admin/drivers never triggers /:id single driver inspector handler', async () => {
      const seededDriver = createDriverFixture({ fullName: 'Collision Guard Driver' });

      // GET /api/v1/admin/drivers must resolve to directory desk, NOT profile inspector
      const res = await request(app)
        .get('/api/v1/admin/drivers')
        .expect(200);

      // Directory desk responds with data.drivers array & data.pagination
      expect(res.body.data.drivers).toBeInstanceOf(Array);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.message).toBe('Drivers directory retrieved successfully.');

      // Profile inspector specific properties MUST NOT exist on directory response
      expect(res.body.data.fleetReadiness).toBeUndefined();
      expect(res.body.data.ongoingTrip).toBeUndefined();
      expect(res.body.data.upcomingAssignedTrips).toBeUndefined();

      // Trailing slash variant GET /api/v1/admin/drivers/ must also route cleanly to directory
      const trailingSlashRes = await request(app)
        .get('/api/v1/admin/drivers/')
        .expect(200);
      expect(trailingSlashRes.body.data.drivers).toBeInstanceOf(Array);
      expect(trailingSlashRes.body.data.pagination).toBeDefined();

      // In contrast, calling /:id with the valid driver UUID must trigger the profile inspector
      const profileRes = await request(app)
        .get(`/api/v1/admin/drivers/${seededDriver.id}`)
        .expect(200);
      expect(profileRes.body.message).toBe('Driver profile and fleet audit details fetched successfully.');
      expect(profileRes.body.data.driver).toBeDefined();
      expect(profileRes.body.data.fleetReadiness).toBeDefined();

      // Calling /:id with an invalid non-UUID string triggers the UUID parameter validator on /:id
      const invalidUuidRes = await request(app)
        .get('/api/v1/admin/drivers/not-a-valid-uuid')
        .expect(400);
      expect(invalidUuidRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(invalidUuidRes.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'id',
            message: 'Driver ID must be a valid UUID',
          }),
        ])
      );
    });
  });

  // ============================================================================
  // Suite 7: High-Volume Slicing & Pagination Math Boundary
  // ============================================================================
  describe('Suite 7: High-Volume Slicing & Pagination Math Boundary', () => {
    const TOTAL_DRIVERS = 25;
    let seededDrivers: AdminDriverEntity[] = [];

    beforeEach(() => {
      seededDrivers = [];
      // Seed 25 drivers with sequential timestamps to guarantee deterministic ordering
      for (let i = 1; i <= TOTAL_DRIVERS; i++) {
        const paddedNum = i.toString().padStart(2, '0');
        const driver = createDriverFixture({
          fullName: `Driver Index ${paddedNum}`,
          driverCode: `DRV-INDEX-${paddedNum}`,
          createdAt: new Date(1767225600000 + i * 60000), // Incremented timestamps
        });
        seededDrivers.push(driver);
      }
    });

    it('should deterministically slice 25 drivers across pages 1, 2, 3, 4 with exact pagination math (limit=7)', async () => {
      const LIMIT = 7;
      const EXPECTED_TOTAL_PAGES = 4; // ceil(25 / 7) = 4

      // Page 1: 7 drivers, hasNextPage: true, hasPrevPage: false
      const page1Res = await request(app)
        .get(`/api/v1/admin/drivers?page=1&limit=${LIMIT}&sortBy=createdAt&sortOrder=asc`)
        .expect(200);

      expect(page1Res.body.data.drivers.length).toBe(7);
      expect(page1Res.body.data.pagination).toEqual({
        page: 1,
        limit: 7,
        total: 25,
        totalPages: EXPECTED_TOTAL_PAGES,
        hasNextPage: true,
        hasPrevPage: false,
      });
      const page1Codes = page1Res.body.data.drivers.map((d: any) => d.driverCode);
      expect(page1Codes[0]).toBe('DRV-INDEX-01');
      expect(page1Codes[6]).toBe('DRV-INDEX-07');

      // Page 2: 7 drivers, hasNextPage: true, hasPrevPage: true
      const page2Res = await request(app)
        .get(`/api/v1/admin/drivers?page=2&limit=${LIMIT}&sortBy=createdAt&sortOrder=asc`)
        .expect(200);

      expect(page2Res.body.data.drivers.length).toBe(7);
      expect(page2Res.body.data.pagination).toEqual({
        page: 2,
        limit: 7,
        total: 25,
        totalPages: EXPECTED_TOTAL_PAGES,
        hasNextPage: true,
        hasPrevPage: true,
      });
      const page2Codes = page2Res.body.data.drivers.map((d: any) => d.driverCode);
      expect(page2Codes[0]).toBe('DRV-INDEX-08');
      expect(page2Codes[6]).toBe('DRV-INDEX-14');

      // Page 3: 7 drivers, hasNextPage: true, hasPrevPage: true
      const page3Res = await request(app)
        .get(`/api/v1/admin/drivers?page=3&limit=${LIMIT}&sortBy=createdAt&sortOrder=asc`)
        .expect(200);

      expect(page3Res.body.data.drivers.length).toBe(7);
      expect(page3Res.body.data.pagination).toEqual({
        page: 3,
        limit: 7,
        total: 25,
        totalPages: EXPECTED_TOTAL_PAGES,
        hasNextPage: true,
        hasPrevPage: true,
      });
      const page3Codes = page3Res.body.data.drivers.map((d: any) => d.driverCode);
      expect(page3Codes[0]).toBe('DRV-INDEX-15');
      expect(page3Codes[6]).toBe('DRV-INDEX-21');

      // Page 4: 4 drivers, hasNextPage: false, hasPrevPage: true
      const page4Res = await request(app)
        .get(`/api/v1/admin/drivers?page=4&limit=${LIMIT}&sortBy=createdAt&sortOrder=asc`)
        .expect(200);

      expect(page4Res.body.data.drivers.length).toBe(4);
      expect(page4Res.body.data.pagination).toEqual({
        page: 4,
        limit: 7,
        total: 25,
        totalPages: EXPECTED_TOTAL_PAGES,
        hasNextPage: false,
        hasPrevPage: true,
      });
      const page4Codes = page4Res.body.data.drivers.map((d: any) => d.driverCode);
      expect(page4Codes[0]).toBe('DRV-INDEX-22');
      expect(page4Codes[3]).toBe('DRV-INDEX-25');

      // Page 5: 0 drivers (beyond total pages), hasNextPage: false, hasPrevPage: true
      const page5Res = await request(app)
        .get(`/api/v1/admin/drivers?page=5&limit=${LIMIT}&sortBy=createdAt&sortOrder=asc`)
        .expect(200);

      expect(page5Res.body.data.drivers).toEqual([]);
      expect(page5Res.body.data.pagination).toEqual({
        page: 5,
        limit: 7,
        total: 25,
        totalPages: EXPECTED_TOTAL_PAGES,
        hasNextPage: false,
        hasPrevPage: true,
      });

      // Verification of Zero Overlap & Mathematical Completeness
      const allExtractedIds = [
        ...page1Res.body.data.drivers.map((d: any) => d.id),
        ...page2Res.body.data.drivers.map((d: any) => d.id),
        ...page3Res.body.data.drivers.map((d: any) => d.id),
        ...page4Res.body.data.drivers.map((d: any) => d.id),
      ];

      expect(allExtractedIds.length).toBe(25);
      const uniqueIdsSet = new Set(allExtractedIds);
      expect(uniqueIdsSet.size).toBe(25);
    });

    it('should return all 25 drivers on page 1 when limit=25 with totalPages=1, hasNextPage=false', async () => {
      const res = await request(app)
        .get('/api/v1/admin/drivers?page=1&limit=25')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(25);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 25,
        total: 25,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });

    it('should respect maximum allowed limit boundary (limit=100) and return single page', async () => {
      const res = await request(app)
        .get('/api/v1/admin/drivers?page=1&limit=100')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(25);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 100,
        total: 25,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });
  });
});
