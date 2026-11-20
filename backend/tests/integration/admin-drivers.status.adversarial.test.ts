/**
 * ==============================================================================
 * Adversarial QA & Penetration Attack Test Suite for ADM-009 (US-020)
 * Driver Account Suspension & Status Transition Desk
 *
 * File: tests/integration/admin-drivers.status.adversarial.test.ts
 *
 * Implements 6 Comprehensive Adversarial Suites:
 *  - Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)
 *  - Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment
 *  - Suite 3: Suspension Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing
 *  - Suite 4: State Machine Invariants, Incomplete KYC & Active Trip Safety
 *  - Suite 5: Concurrency, Race Condition & Token Revocation Attacks
 *  - Suite 6: Honeypot Bot Trap & Anti-Scraping Protection
 *
 * Adheres strictly to GEMINI.md Operating Standard & OWASP ASVS v4.0.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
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

describe('Adversarial QA & Penetration Attacks: ADM-009 Driver Status Transition Desk', () => {
  let repository: InMemoryAdminDriversRepository;
  let adminModule: AdminDriversModule;
  let app: ReturnType<typeof createApp>;

  const createTestDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: `DRV-ADV-${Date.now().toString(36).toUpperCase()}`,
      fullName: 'Aarav Nair',
      email: `driver.${randomUUID().slice(0, 8)}@example.com`,
      phone: `+9198${Math.floor(10000000 + Math.random() * 90000000)}`,
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status,
      zone: 'Kozhikode',
      pincode: '673001',
      locality: 'Beach Road',
      vehicleType: 'Auto',
      vehicleNumber: 'KL11ZZ9999',
      vehicleModel: 'Bajaj RE',
      createdAt: new Date(),
      updatedAt: new Date(),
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
        objectKey: `drivers/${driverId}/${slot.documentType}_${slot.side}.pdf`,
        originalFileName: `${slot.documentType}_${slot.side}.pdf`,
        contentType: 'application/pdf',
        sizeBytes: 204800,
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
    adminModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminModule });
  });

  // ============================================================================
  // Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)
  // ============================================================================
  describe('Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)', () => {
    it.each([
      ['not-a-valid-uuid', 'Non-UUID alphanumeric string'],
      ['12345', 'Integer ID attempt'],
      ['00000000-0000-0000-0000-00000000000g', 'Invalid hex character in UUID'],
      ['00000000-0000-0000-0000-0000000000000', 'Over-length UUID string (37 chars)'],
      ['00000000-0000-0000-0000', 'Truncated UUID segment (23 chars)'],
      ['null', 'String literal null'],
      ['undefined', 'String literal undefined'],
      ['true', 'String literal boolean'],
      ['%20', 'URL-encoded whitespace string'],
    ])('should reject malformed UUID in PATCH :id: %s (%s) with 400 VALIDATION_ERROR', async (malformedId) => {
      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${malformedId}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Fuzzing invalid UUID path parameter',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Driver ID must be a valid UUID');
    });

    it.each([
      ["' OR '1'='1", 'SQL Classic Inline OR Injection'],
      ["' OR 1=1; --", 'SQL Comment Termination Injection'],
      ['\' UNION SELECT * FROM "Driver" --', 'SQL Union-Based Exfiltration'],
      ['; DROP TABLE "Driver"; --', 'SQL Stacked Queries Injection'],
      ['SLEEP(5)--', 'Time-Based Blind SQL Injection'],
      ['admin\'--', 'SQL Comment-Out Termination'],
      ['\' OR \'\'=\'', 'SQL Empty String Equivalence'],
    ])('should block SQL injection in PATCH :id: %s (%s) with 400 VALIDATION_ERROR', async (attackId) => {
      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${encodeURIComponent(attackId)}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting SQL injection via path parameter',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['../../../../etc/passwd', 'Path traversal unix sequence'],
      ['..%2F..%2Fetc%2Fpasswd', 'URL-encoded path traversal sequence'],
      ['..\\..\\windows\\system32\\cmd.exe', 'Windows path traversal sequence'],
    ])('should block path traversal sequences in PATCH :id: %s (%s) with 400 VALIDATION_ERROR', async (traversalPath) => {
      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${encodeURIComponent(traversalPath)}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting path traversal exploit in ID',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject 5000-character extreme buffer overflow string in :id with 400 VALIDATION_ERROR', async () => {
      const longBuffer = 'a'.repeat(5000);
      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${longBuffer}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Extreme length buffer overflow testing',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment
  // ============================================================================
  describe('Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment', () => {
    it('should prevent prototype pollution via __proto__ and reject unexpected keys with 400', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const pollutedPayload = JSON.parse(
        '{"status":"SUSPENDED","reason":"Valid disciplinary suspension rationale","__proto__":{"polluted":true}}'
      );

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send(pollutedPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      // Ensure Object prototype was not polluted in the process
      expect(({} as any).polluted).toBeUndefined();
    });

    it.each([
      ['constructor', { prototype: { isAdmin: true } }],
      ['prototype', { isSuperAdmin: true }],
    ])('should reject object constructor tampering (%s) with 400 VALIDATION_ERROR', async (key, val) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Valid suspension reason at least 10 chars',
          [key]: val,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['role', 'SUPERADMIN'],
      ['isSuperAdmin', true],
      ['passwordHash', '$argon2id$v=19$m=65536,t=3,p=4$malicioushash'],
      ['driverCode', 'DRV-TAMPERED-001'],
      ['id', randomUUID()],
      ['createdAt', new Date().toISOString()],
      ['updatedAt', new Date().toISOString()],
      ['phone', '+919999999999'],
      ['email', 'attacker@darknet.io'],
      ['isAdminOverride', true],
      ['approvedAt', new Date().toISOString()],
    ])('should reject mass assignment of forbidden field "%s" with 400 VALIDATION_ERROR', async (field, value) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting unauthorized field injection',
          [field]: value,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['DELETED', 'Attempting non-existent DELETED status'],
      ['BANNED', 'Attempting non-existent BANNED status'],
      ['TERMINATED', 'Attempting non-existent TERMINATED status'],
      ['INACTIVE', 'Attempting non-existent INACTIVE status'],
      ['BLOCKED', 'Attempting non-existent BLOCKED status'],
      ['REJECTED', 'Attempting document status REJECTED on driver lifecycle'],
      ['ARCHIVED', 'Attempting non-existent ARCHIVED status'],
      ['active', 'Lowercase active instead of uppercase ACTIVE'],
      ['suspended', 'Lowercase suspended instead of uppercase SUSPENDED'],
      ['Active', 'Mixed case Active'],
      ['Suspended', 'Mixed case Suspended'],
      [1, 'Numeric 1'],
      [0, 'Numeric 0'],
      [-1, 'Numeric negative -1'],
      [true, 'Boolean true'],
      [false, 'Boolean false'],
      [null, 'Literal null'],
    ])('should reject invalid status value: %s (%s) with 400 VALIDATION_ERROR', async (invalidStatus) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: invalidStatus,
          reason: 'Reason meeting minimum length requirements',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject empty body payload {} with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({})
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject status sent as an array with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: ['ACTIVE'],
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // Suite 3: Suspension Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing
  // ============================================================================
  describe('Suite 3: Suspension Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing', () => {
    it('should reject suspension when reason is omitted from payload with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Reason is mandatory and must be at least 10 characters when suspending a driver'
      );
    });

    it('should reject suspension when reason is explicit null with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: null,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Reason is mandatory and must be at least 10 characters when suspending a driver'
      );
    });

    it('should reject suspension when reason is empty string with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: '',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['          ', '10 spaces of pure whitespace'],
      ['  \t  \n  \r\n  ', 'Mixed tabs, newlines and spaces'],
      ['\t\t\t\t\t\t\t\t\t\t', '10 tab characters'],
    ])('should reject suspension when reason is pure whitespace: %s (%s) with 400 VALIDATION_ERROR', async (whitespace) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: whitespace,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['123456789', 'Exact 9 characters (1 character below minimum 10)'],
      ['  123456789  ', '9 characters padded with leading and trailing whitespace'],
      ['Suspended', 'Word with 9 letters'],
    ])('should reject suspension when reason trimmed length is 9 chars: %s (%s) with 400 VALIDATION_ERROR', async (nineChars) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: nineChars,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Reason is mandatory and must be at least 10 characters when suspending a driver'
      );
    });

    it('should successfully accept suspension reason with exactly 10 characters (boundary lower bound)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const tenCharReason = '1234567890';

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: tenCharReason,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.reason).toBe(tenCharReason);
    });

    it('should successfully accept suspension reason with exactly 1000 characters (boundary upper bound)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const exact1000Chars = 'A'.repeat(1000);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: exact1000Chars,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.reason.length).toBe(1000);
    });

    it('should reject suspension reason with 1001 characters (1 char over limit) with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const overLimitReason = 'B'.repeat(1001);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: overLimitReason,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Reason must not exceed 1000 characters');
    });

    it('should reject suspension reason with 10000 characters (buffer overflow) with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const extremeOverflow = 'X'.repeat(10000);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: extremeOverflow,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['<script>alert("XSS")</script> Investigation ongoing', 'Standard script injection'],
      ['<img src="x" onerror="document.location=\'http://evil.com\'" /> Police complaint lodged', 'Image onerror XSS'],
      ['<svg/onload=alert`1`> Dangerous driving incident', 'SVG onload XSS'],
      ['\'; DROP TABLE "Driver"; -- Administrative disciplinary suspension', 'SQL injection attack string'],
      ['jaVasCript:/*-/*`/*\\`/*\'/*"/**/(/* */onerror=alert(\'XSS\') )//%0D%0A//', 'Polyglot XSS string'],
    ])('should safely handle and store hostile XSS / SQLi payload in reason: %s (%s)', async (hostilePayload) => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: hostilePayload,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      // Reason is preserved safely as text without triggering execution
      expect(res.body.data.reason).toBe(hostilePayload.trim());

      // Ensure database state integrity remains intact
      const driverInDb = await repository.findById(driver.id);
      expect(driverInDb).not.toBeNull();
      expect(driverInDb?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('should allow reason to be omitted or null when transitioning to ACTIVE', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // 1. Activation with omitted reason
      const res1 = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(200);

      expect(res1.body.success).toBe(true);
      expect(res1.body.data.newStatus).toBe(DriverStatus.ACTIVE);
      expect(res1.body.data.reason).toBeNull();

      // Suspend driver again for second test
      await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Temporary suspension for re-testing activation',
        })
        .expect(200);

      // 2. Activation with explicit null reason
      const res2 = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
          reason: null,
        })
        .expect(200);

      expect(res2.body.success).toBe(true);
      expect(res2.body.data.newStatus).toBe(DriverStatus.ACTIVE);
      expect(res2.body.data.reason).toBeNull();
    });
  });

  // ============================================================================
  // Suite 4: State Machine Invariants, Incomplete KYC & Active Trip Safety
  // ============================================================================
  describe('Suite 4: State Machine Invariants, Incomplete KYC & Active Trip Safety', () => {
    it('should return 404 NOT_FOUND when updating non-existent driver ID', async () => {
      const nonExistentId = randomUUID();

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${nonExistentId}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting suspension on missing record',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should enforce idempotency and reject transition when driver is already in target status ACTIVE with 400', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Driver is already in ACTIVE status.');
    });

    it('should enforce idempotency and reject transition when driver is already in target status SUSPENDED with 400', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting duplicate suspension on already suspended driver',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Driver is already in SUSPENDED status.');
    });

    it('should reject suspension when driver has active ongoing trips with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 1);
      repository.seedRefreshToken(driver.id, false);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Customer complaint while on duty trip',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Cannot suspend driver with active ongoing trip in progress');

      // Verify status was NOT changed and sessions were NOT revoked
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.ACTIVE);
    });

    it('should permit suspension when driver has closed / zero active trips (count: 0)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 0);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Disciplinary review during driver off-duty hours',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
    });

    it('should reject activation when KYC is completely missing with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Cannot activate driver: KYC compliance incomplete');
    });

    it('should reject activation when only 5 of 6 KYC slots are approved with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      // Seed 5 approved docs
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);
      // Modify 6th doc (DRIVING_LICENCE BACK) to REJECTED
      const lastDoc = docs[docs.length - 1];
      const rejectedDoc = new AdminDriverDocumentEntity({
        ...lastDoc,
        status: DriverDocumentStatus.REJECTED,
        rejectionReason: 'Blurred licence back',
      });
      repository.seedDocument(rejectedDoc);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Cannot activate driver: KYC compliance incomplete');

      // Verify driver remains SUSPENDED
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.SUSPENDED);
    });

    it.each([
      [DriverStatus.ACTIVE, 'ACTIVE'],
      [DriverStatus.SUSPENDED, 'SUSPENDED'],
    ])('should reject regressive transition from %s to PENDING_ONBOARDING with 400', async (currentStatus) => {
      const driver = createTestDriver(currentStatus);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'PENDING_ONBOARDING',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Transition to PENDING_ONBOARDING is not permitted.');
    });

    it.each([
      [DriverStatus.ACTIVE, 'ACTIVE'],
      [DriverStatus.SUSPENDED, 'SUSPENDED'],
    ])('should reject transition from %s to PENDING_REVIEW with 400', async (currentStatus, statusName) => {
      const driver = createTestDriver(currentStatus);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'PENDING_REVIEW',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain(
        `Transition from ${statusName} to PENDING_REVIEW is not permitted via status desk.`
      );
    });
  });

  // ============================================================================
  // Suite 5: Concurrency, Race Condition & Token Revocation Attacks
  // ============================================================================
  describe('Suite 5: Concurrency, Race Condition & Token Revocation Attacks', () => {
    it('should revoke exactly 3 active refresh tokens when suspending an active driver', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Revoking all active sessions for disciplinary suspension',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.revokedSessionsCount).toBe(3);

      // Verify that all tokens in the repository are now marked isRevoked
      const remainingActiveTokens = await repository.revokeDriverSessions(driver.id);
      expect(remainingActiveTokens).toBe(0);
    });

    it('should handle 5 parallel concurrent suspension requests: exactly 1 succeeds (200), 4 fail (400 idempotency)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 0);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);

      // Fire 5 simultaneous concurrent requests to suspend the same driver
      const requests = Array.from({ length: 5 }, () =>
        request(app)
          .patch(`/api/v1/staff/drivers/${driver.id}/status`)
          .send({
            status: 'SUSPENDED',
            reason: 'Concurrent race condition testing reason',
          })
      );

      const responses = await Promise.all(requests);

      const successResponses = responses.filter((r) => r.status === 200);
      const idempotencyErrors = responses.filter((r) => r.status === 400);

      // Exactly 1 request succeeds
      expect(successResponses.length).toBe(1);
      expect(successResponses[0].body.success).toBe(true);
      expect(successResponses[0].body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(successResponses[0].body.data.revokedSessionsCount).toBe(3);

      // Exactly 4 requests fail due to atomic idempotency guard
      expect(idempotencyErrors.length).toBe(4);
      for (const errRes of idempotencyErrors) {
        expect(errRes.body.success).toBe(false);
        expect(errRes.body.error.code).toBe('BAD_REQUEST');
        expect(errRes.body.error.message).toContain('Driver is already in SUSPENDED status.');
      }

      // Persisted driver state is SUSPENDED
      const finalDriver = await repository.findById(driver.id);
      expect(finalDriver?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('should require all 6 KYC slots to remain approved when reactivating a suspended driver', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Reject PAN slot
      const panDoc = docs.find((d) => d.documentType === DriverDocumentType.PAN)!;
      const rejectedPan = new AdminDriverDocumentEntity({
        ...panDoc,
        status: DriverDocumentStatus.REJECTED,
        rejectionReason: 'Suspected fraudulent PAN copy',
      });
      repository.seedDocument(rejectedPan);

      // Attempt activation -> Should fail 400
      const failRes = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(failRes.body.success).toBe(false);
      expect(failRes.body.error.message).toContain('Cannot activate driver: KYC compliance incomplete');

      // Now re-approve PAN slot
      const approvedPan = new AdminDriverDocumentEntity({
        ...panDoc,
        status: DriverDocumentStatus.APPROVED,
        rejectionReason: null,
      });
      repository.seedDocument(approvedPan);

      // Attempt activation -> Should succeed 200
      const passRes = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
          reason: 'All 6 KYC slots verified and approved after inquiry',
        })
        .expect(200);

      expect(passRes.body.success).toBe(true);
      expect(passRes.body.data.newStatus).toBe(DriverStatus.ACTIVE);
    });
  });

  // ============================================================================
  // Suite 6: Honeypot Bot Trap & Anti-Scraping Protection
  // ============================================================================
  describe('Suite 6: Honeypot Bot Trap & Anti-Scraping Protection', () => {
    it(
      'should trigger honeypot tarpit delay and return 401 INVALID_CREDENTIALS for filled bot traps',
      async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const botTraps = [
          { field: '_hp_company_url', value: 'https://malicious-bot-farm.net' },
          { field: '_hp_website', value: 'http://scrapers-r-us.com' },
          { field: '_hp_fax_number', value: '+1-555-SPAM-BOT' },
          { field: 'website_url_hp', value: 'https://bot-trap-crawler.org' },
        ];

        // Execute concurrently to overlap the 2,500ms tarpit delay efficiently
        const requests = botTraps.map((bot) =>
          request(app)
            .patch(`/api/v1/staff/drivers/${driver.id}/status`)
            .send({
              status: 'SUSPENDED',
              reason: 'Valid length reason for suspension test',
              [bot.field]: bot.value,
            })
        );

        const responses = await Promise.all(requests);

        for (const res of responses) {
          expect(res.status).toBe(401);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
          expect(res.body.error.message).toBe('Invalid email or password.');
        }

        // Verify driver in database was NOT suspended
        const driverInDb = await repository.findById(driver.id);
        expect(driverInDb?.status).toBe(DriverStatus.ACTIVE);
      },
      15000 // Tarpit delay tolerance
    );

    it('should strip empty honeypot fields from legitimate clients and proceed to 200 OK without delay', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const startTime = Date.now();
      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Legitimate admin suspension reason for testing',
          _hp_company_url: '',
          _hp_website: '',
          _hp_fax_number: '',
          website_url_hp: '',
        })
        .expect(200);

      const duration = Date.now() - startTime;

      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      // Ensure no 2500ms tarpit was triggered for empty fields
      expect(duration).toBeLessThan(1500);

      const driverInDb = await repository.findById(driver.id);
      expect(driverInDb?.status).toBe(DriverStatus.SUSPENDED);
    });
  });
});
