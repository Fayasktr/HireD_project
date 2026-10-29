/**
 * ==============================================================================
 * Adversarial QA & Penetration Attack Test Suite for ADM-008 (US-019)
 * Driver KYC Document Inspection & Verification Desk
 *
 * File: tests/integration/admin-drivers.kyc.adversarial.test.ts
 *
 * Implements 6 Comprehensive Adversarial Suites:
 *  - Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id and :docType)
 *  - Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment
 *  - Suite 3: Rejection Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing
 *  - Suite 4: State Machine Invariants, Incomplete KYC & Suspension Exploit Resistance
 *  - Suite 5: Race Condition & Concurrency Resistance on 6th Slot Promotion
 *  - Suite 6: Honeypot Bot Trap & Anti-Scraping Verification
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

describe('Adversarial QA & Penetration Attacks: ADM-008 Driver KYC Verification Desk', () => {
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

  const seedDocument = (
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW,
    rejectionReason: string | null = null,
    objectKey: string = `drivers/${driverId}/${documentType}_${side}.pdf`
  ): AdminDriverDocumentEntity => {
    const doc = new AdminDriverDocumentEntity({
      id: randomUUID(),
      driverId,
      documentType,
      side,
      objectKey,
      originalFileName: `${documentType}_${side}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 204800,
      status,
      submittedAt: new Date(),
      reviewedAt:
        status === DriverDocumentStatus.APPROVED || status === DriverDocumentStatus.REJECTED
          ? new Date()
          : null,
      rejectionReason,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDocument(doc);
    return doc;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) => seedDocument(driverId, slot.documentType, slot.side, status));
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    adminModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminModule });
  });

  // ============================================================================
  // Suite 1: URL & Path Parameter Fuzzing & Injection Attacks
  // ============================================================================
  describe('Suite 1: URL & Path Parameter Fuzzing & Injection Attacks', () => {
    describe('GET /api/v1/admin/drivers/:id/documents - :id Fuzzing', () => {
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
      ])('should reject malformed UUID in GET :id: %s (%s) with 400 VALIDATION_ERROR', async (malformedId) => {
        const res = await request(app)
          .get(`/api/v1/admin/drivers/${malformedId}/documents`)
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Driver ID must be a valid UUID');
      });

      it.each([
        ["' OR 1=1; --", 'Classic SQL Boolean injection'],
        ["' UNION SELECT * FROM \"Driver\" --", 'SQL UNION injection'],
        ['; DROP TABLE "Driver"; --', 'SQL stacked query drop attempt'],
        ['SLEEP(5)--', 'SQL time-based blind injection'],
        ['admin\'--', 'SQL comment termination attempt'],
        ['../../../../etc/passwd', 'Path traversal sequence'],
        ['<script>alert(1)</script>', 'Reflected XSS injection in path'],
      ])('should block SQLi and hostile attack strings in GET :id: %s (%s) with 400', async (attackId) => {
        const res = await request(app)
          .get(`/api/v1/admin/drivers/${encodeURIComponent(attackId)}/documents`)
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('PATCH /api/v1/admin/drivers/:id/documents/:docType - :id & :docType Fuzzing', () => {
      it.each([
        ['invalid-uuid-1', 'Invalid UUID format'],
        ['00000000-0000-0000-0000-00000000000Z', 'Invalid UUID hex'],
        ["' OR '1'='1", 'SQL injection in driver ID'],
        ['; DROP TABLE "DriverDocument"; --', 'Stacked SQL injection in driver ID'],
      ])('should reject invalid UUID in PATCH :id: %s (%s) with 400 VALIDATION_ERROR', async (malformedId) => {
        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${encodeURIComponent(malformedId)}/documents/PCC`)
          .send({ status: 'APPROVED' })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Driver ID must be a valid UUID');
      });

      it.each([
        ['PASSPORT', 'Non-whitelisted docType: PASSPORT'],
        ['VOTER_ID', 'Non-whitelisted docType: VOTER_ID'],
        ['RATION_CARD', 'Non-whitelisted docType: RATION_CARD'],
        ['BIRTH_CERTIFICATE', 'Non-whitelisted docType: BIRTH_CERTIFICATE'],
        ['ELECTRICITY_BILL', 'Non-whitelisted docType: ELECTRICITY_BILL'],
        ['BANK_STATEMENT', 'Non-whitelisted docType: BANK_STATEMENT'],
        ['CREDIT_CARD', 'Non-whitelisted docType: CREDIT_CARD'],
      ])('should reject non-whitelisted document type in PATCH :docType: %s (%s) with 400', async (invalidDocType) => {
        const driver = createTestDriver();
        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/${invalidDocType}`)
          .send({ status: 'APPROVED' })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Invalid document type');
      });

      it.each([
        ['pcc', 'Lowercase pcc'],
        ['pan', 'Lowercase pan'],
        ['aadhaar', 'Lowercase aadhaar'],
        ['driving_licence', 'Lowercase driving_licence'],
        ['Pcc', 'Capitalized Pcc'],
        ['Pan', 'Capitalized Pan'],
        ['Aadhaar', 'Capitalized Aadhaar'],
        ['Driving_Licence', 'Title case Driving_Licence'],
        ['DRIVING-LICENCE', 'Hyphenated enum variant'],
      ])('should reject lowercase and mixed-case enum variants in PATCH :docType: %s (%s) with 400', async (invalidCaseDoc) => {
        const driver = createTestDriver();
        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/${invalidCaseDoc}`)
          .send({ status: 'APPROVED' })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Invalid document type');
      });

      it.each([
        ["PCC' OR '1'='1", 'SQL injection in docType parameter'],
        ['PCC; DROP TABLE "DriverDocument"; --', 'Stacked query SQL injection in docType'],
        ['PCC UNION SELECT * FROM "DriverDocument"', 'UNION injection in docType'],
        ['<script>alert(1)</script>', 'XSS injection in docType'],
        ['..%2Fsecret', 'Path traversal sequence in docType'],
      ])('should reject injection attack strings in PATCH :docType: %s (%s) with 400', async (attackDocType) => {
        const driver = createTestDriver();
        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/${encodeURIComponent(attackDocType)}`)
          .send({ status: 'APPROVED' })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain('Invalid document type');
      });
    });
  });

  // ============================================================================
  // Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment
  // ============================================================================
  describe('Suite 2: Payload Tampering, Prototype Pollution & Mass Assignment', () => {
    it('should reject prototype pollution attempts (__proto__) with 400 and prevent Object pollution', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const pollutedPayload = JSON.parse('{"status": "APPROVED", "__proto__": {"polluted": true, "isAdmin": true}}');

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send(pollutedPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');

      // Assert global Object prototype was not contaminated
      expect(({} as any).polluted).toBeUndefined();
      expect(({} as any).isAdmin).toBeUndefined();
    });

    it('should reject constructor.prototype pollution attempts with 400', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          constructor: {
            prototype: {
              polluted: true,
            },
          },
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(({} as any).polluted).toBeUndefined();
    });

    it.each([
      [{ role: 'SUPER_ADMIN' }, 'Mass assignment: role'],
      [{ isSuperAdmin: true }, 'Mass assignment: isSuperAdmin'],
      [{ isAdmin: true }, 'Mass assignment: isAdmin'],
      [{ driverId: randomUUID() }, 'Mass assignment: driverId override attempt'],
      [{ id: randomUUID() }, 'Mass assignment: document id override attempt'],
      [{ objectKey: 's3://malicious-bucket/backdoor.sh' }, 'Mass assignment: objectKey hijacking'],
      [{ forceActivate: true }, 'Mass assignment: forceActivate backdoor flag'],
      [{ submittedAt: '2020-01-01T00:00:00.000Z' }, 'Mass assignment: submittedAt timestamp tampering'],
      [{ reviewedAt: '2020-01-01T00:00:00.000Z' }, 'Mass assignment: reviewedAt timestamp tampering'],
      [{ passwordHash: 'injected-argon2-hash' }, 'Mass assignment: passwordHash injection'],
      [{ status_admin: 'SUPER_APPROVED' }, 'Mass assignment: status_admin parameter injection'],
      [{ isFullyCompliant: true }, 'Mass assignment: isFullyCompliant computed flag spoofing'],
    ])('should reject unauthorized field injection: %s (%s) with 400 due to .strict()', async (extraField) => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          ...extraField,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Unrecognized key(s) in object');
    });

    it.each([
      ['approved', 'Lowercase approved'],
      ['rejected', 'Lowercase rejected'],
      ['ACCEPTED', 'Non-enum status ACCEPTED'],
      ['VERIFIED', 'Non-enum status VERIFIED'],
      ['ACTIVE', 'Driver status string ACTIVE'],
      ['PENDING', 'Non-enum status PENDING'],
      ['PENDING_REVIEW', 'Initial state status PENDING_REVIEW'],
      ['PENDING_UPLOAD', 'Unuploaded state status PENDING_UPLOAD'],
      ['SUSPENDED', 'Driver lifecycle status SUSPENDED'],
      ['DELETED', 'Non-enum status DELETED'],
      ['', 'Empty string'],
    ])('should reject illegal status enum strings in payload: %s (%s) with 400', async (illegalStatus) => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: illegalStatus,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Status must be either APPROVED or REJECTED');
    });

    it.each([
      ['front', 'Lowercase front'],
      ['back', 'Lowercase back'],
      ['single', 'Lowercase single'],
      ['LEFT', 'Invalid side enum LEFT'],
      ['RIGHT', 'Invalid side enum RIGHT'],
      ['BOTH', 'Invalid side enum BOTH'],
      ['TOP', 'Invalid side enum TOP'],
      ['REAR', 'Invalid side enum REAR'],
    ])('should reject illegal side enum strings in payload: %s (%s) with 400', async (illegalSide) => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/AADHAAR`)
        .send({
          status: 'APPROVED',
          side: illegalSide,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Side must be one of SINGLE, FRONT, BACK');
    });
  });

  // ============================================================================
  // Suite 3: Rejection Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing
  // ============================================================================
  describe('Suite 3: Rejection Reason Edge Cases, Boundary Limits & XSS/Payload Fuzzing', () => {
    it.each([
      [{}, 'Omitted rejectionReason field'],
      [{ rejectionReason: null }, 'Explicit null value'],
      [{ rejectionReason: '' }, 'Empty string'],
      [{ rejectionReason: '   ' }, 'Whitespace only string (spaces)'],
      [{ rejectionReason: '\t\n\r  ' }, 'CRLF and tab whitespace only'],
      [{ rejectionReason: 'a' }, '1 character string (under min 3)'],
      [{ rejectionReason: 'ab' }, '2 character string (under min 3)'],
      [{ rejectionReason: '  ab  ' }, '2 characters padded with whitespace'],
    ])('should reject invalid or missing rejectionReason on REJECTED status: %j (%s) with 400', async (reasonPayload) => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'REJECTED',
          ...reasonPayload,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Rejection reason is mandatory when rejecting a document (minimum 3 characters)'
      );
    });

    describe('Boundary Limits for Rejection Reason', () => {
      it('should accept exact minimum boundary of 3 characters with 200 OK', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: 'Bad',
          })
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
        expect(res.body.data.document.rejectionReason).toBe('Bad');
      });

      it('should accept exact maximum boundary of 1000 characters with 200 OK', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const maxReason = 'R'.repeat(1000);
        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: maxReason,
          })
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
        expect(res.body.data.document.rejectionReason).toBe(maxReason);
      });

      it('should reject rejectionReason exceeding 1000 characters (1001 chars) with 400', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: 'R'.repeat(1001),
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain(
          'Rejection reason must not exceed 1000 characters'
        );
      });

      it('should reject extreme buffer overflow attempt (10,000 characters) with 400', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: 'M'.repeat(10000),
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(JSON.stringify(res.body.error.details)).toContain(
          'Rejection reason must not exceed 1000 characters'
        );
      });
    });

    describe('XSS & SQL Injection Fuzzing in Rejection Reason', () => {
      it.each([
        ['<script>alert("XSS")</script>', 'Classic script tag injection'],
        ['<img src="x" onerror="alert(document.cookie)">', 'Image onerror XSS vector'],
        ['"><svg onload=alert(1)>', 'SVG onload breakout vector'],
        ['javascript:fetch("https://evil.com")', 'Javascript pseudo-protocol payload'],
        ['{{constructor.constructor("alert(1)")()}}', 'Template engine SSTI payload'],
      ])('should safely store and serialize XSS payloads as harmless strings: %s (%s)', async (xssPayload) => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: xssPayload,
          })
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
        expect(res.body.data.document.rejectionReason).toBe(xssPayload);

        // Verify entity in repository persists literal string without execution
        const docInDb = await repository.findDocumentBySlot(
          driver.id,
          DriverDocumentType.PCC,
          DriverDocumentSide.SINGLE
        );
        expect(docInDb?.rejectionReason).toBe(xssPayload);
      });

      it.each([
        ["' OR '1'='1", 'SQL Boolean tautology injection'],
        ['\'; DROP TABLE "DriverDocument"; --', 'Stacked query drop injection'],
        ['\' UNION SELECT id, passwordHash FROM "Driver" --', 'SQL UNION exfiltration payload'],
        ['" OR ""="', 'Double quoted SQL injection'],
        ['1; UPDATE "Driver" SET status=\'ACTIVE\';--', 'Second-order privilege escalation update'],
      ])('should safely store SQL injection payloads without database compromise: %s (%s)', async (sqliPayload) => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'REJECTED',
            rejectionReason: sqliPayload,
          })
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
        expect(res.body.data.document.rejectionReason).toBe(sqliPayload);

        // Ensure database state is completely intact
        const docInDb = await repository.findDocumentBySlot(
          driver.id,
          DriverDocumentType.PCC,
          DriverDocumentSide.SINGLE
        );
        expect(docInDb).not.toBeNull();
        expect(docInDb?.rejectionReason).toBe(sqliPayload);
      });

      it('should clear rejectionReason to null when reviewing an existing rejected document to APPROVED', async () => {
        const driver = createTestDriver();
        seedDocument(
          driver.id,
          DriverDocumentType.PCC,
          DriverDocumentSide.SINGLE,
          DriverDocumentStatus.REJECTED,
          'Originally blurry photocopy'
        );

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'APPROVED',
          })
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);
        expect(res.body.data.document.rejectionReason).toBeNull();
      });
    });
  });

  // ============================================================================
  // Suite 4: State Machine Invariants, Incomplete KYC & Suspension Exploit Resistance
  // ============================================================================
  describe('Suite 4: State Machine Invariants, Incomplete KYC & Suspension Exploit Resistance', () => {
    it('Invariant 4.1: should strictly prevent driver promotion to ACTIVE when 5 slots are APPROVED and 1 is REJECTED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      // Seed first 5 documents as APPROVED
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.BACK, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);

      // Seed 6th document as PENDING_REVIEW
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.BACK, DriverDocumentStatus.PENDING_REVIEW);

      // Admin reviews 6th slot with REJECTED
      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/DRIVING_LICENCE`)
        .send({
          status: 'REJECTED',
          side: 'BACK',
          rejectionReason: 'Reverse side expiry date is unreadable',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
      expect(res.body.data.isFullyCompliant).toBe(false);
      expect(res.body.data.allSlotsApproved).toBe(false);
      expect(res.body.data.driverStatus).toBe(DriverStatus.PENDING_ONBOARDING);

      // Critical state invariant: Driver in repository MUST NOT be ACTIVE
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(persistedDriver?.isActive()).toBe(false);

      // Verify GET KYC overview reflects compliance state
      const overviewRes = await request(app)
        .get(`/api/v1/admin/drivers/${driver.id}/documents`)
        .expect(200);

      expect(overviewRes.body.data.compliance).toEqual({
        totalRequired: 6,
        approvedCount: 5,
        pendingCount: 0,
        rejectedCount: 1,
        missingCount: 0,
        isFullyCompliant: false,
      });
      expect(overviewRes.body.data.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);
    });

    it('Invariant 4.2: should preserve SUSPENDED driver status when approving the 6th slot (no auto-unfreeze exploit)', async () => {
      // Driver was suspended by platform administrators for disciplinary reasons
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      // Seed 5 approved documents
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.BACK, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);

      // Seed 6th document as PENDING_REVIEW
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.BACK, DriverDocumentStatus.PENDING_REVIEW);

      // Admin approves the 6th slot
      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/DRIVING_LICENCE`)
        .send({
          status: 'APPROVED',
          side: 'BACK',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);
      expect(res.body.data.isFullyCompliant).toBe(true);
      expect(res.body.data.allSlotsApproved).toBe(true);

      // Exploit Defense: Response and repository status MUST strictly remain SUSPENDED!
      expect(res.body.data.driverStatus).toBe(DriverStatus.SUSPENDED);

      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.SUSPENDED);
      expect(persistedDriver?.isSuspended()).toBe(true);
      expect(persistedDriver?.isActive()).toBe(false);
    });

    it('Invariant 4.3: should reject review of PENDING_UPLOAD slot with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver();
      // Document is registered in DB as placeholder slot but no file has been uploaded
      seedDocument(
        driver.id,
        DriverDocumentType.PCC,
        DriverDocumentSide.SINGLE,
        DriverDocumentStatus.PENDING_UPLOAD,
        null,
        '' // Empty objectKey signifies file not uploaded
      );

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Document PCC (SINGLE) has not been uploaded yet');
    });

    it('Invariant 4.4: should return 404 NOT_FOUND when reviewing an unseeded/non-existent document slot', async () => {
      const driver = createTestDriver();
      // No documents seeded at all for this driver

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('DriverDocument with identifier');
      expect(res.body.error.message).toContain('was not found');
    });

    it('Invariant 4.5: should return 404 NOT_FOUND when reviewing documents for a non-existent driver', async () => {
      const nonExistentId = randomUUID();

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${nonExistentId}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain(`Driver with identifier '${nonExistentId}' was not found`);
    });

    it('Invariant 4.6: should verify re-review idempotency and state transition integrity', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);

      // 1. Re-review APPROVED -> APPROVED (Idempotent success)
      const res1 = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({ status: 'APPROVED' })
        .expect(200);

      expect(res1.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);

      // 2. Re-review APPROVED -> REJECTED (Downgrade on audit discovery)
      const res2 = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'REJECTED',
          rejectionReason: 'PCC document is expired upon closer forensic review',
        })
        .expect(200);

      expect(res2.body.data.document.status).toBe(DriverDocumentStatus.REJECTED);
      expect(res2.body.data.document.rejectionReason).toBe('PCC document is expired upon closer forensic review');

      // 3. Re-review REJECTED -> APPROVED (Approval upon appeal submission)
      const res3 = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({ status: 'APPROVED' })
        .expect(200);

      expect(res3.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);
      expect(res3.body.data.document.rejectionReason).toBeNull();
    });

    describe('Invariant 4.7: Side Topology Validation Invariants', () => {
      it('should reject PCC with side FRONT with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
          .send({
            status: 'APPROVED',
            side: 'FRONT',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document type PCC only supports side SINGLE');
      });

      it('should reject PAN with side BACK with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/PAN`)
          .send({
            status: 'APPROVED',
            side: 'BACK',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document type PAN only supports side SINGLE');
      });

      it('should reject AADHAAR with omitted side with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/AADHAAR`)
          .send({
            status: 'APPROVED',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document side (FRONT or BACK) is required for AADHAAR');
      });

      it('should reject AADHAAR with side SINGLE with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/AADHAAR`)
          .send({
            status: 'APPROVED',
            side: 'SINGLE',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document type AADHAAR requires side FRONT or BACK');
      });

      it('should reject DRIVING_LICENCE with omitted side with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/DRIVING_LICENCE`)
          .send({
            status: 'APPROVED',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document side (FRONT or BACK) is required for DRIVING_LICENCE');
      });

      it('should reject DRIVING_LICENCE with side SINGLE with 400 BAD_REQUEST', async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT);

        const res = await request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/DRIVING_LICENCE`)
          .send({
            status: 'APPROVED',
            side: 'SINGLE',
          })
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Document type DRIVING_LICENCE requires side FRONT or BACK');
      });
    });
  });

  // ============================================================================
  // Suite 5: Race Condition & Concurrency Resistance on 6th Slot Promotion
  // ============================================================================
  describe('Suite 5: Race Condition & Concurrency Resistance on 6th Slot Promotion', () => {
    it('should cleanly handle 5 simultaneous concurrent approvals of the 6th slot: all resolve 200, driver is ACTIVE, exactly 6 docs', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      // Seed 5 slots as APPROVED
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.BACK, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);

      // Seed 6th slot as PENDING_REVIEW
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.BACK, DriverDocumentStatus.PENDING_REVIEW);

      // Fire 5 simultaneous concurrent PATCH requests to approve the 6th slot
      const concurrentRequests = Array.from({ length: 5 }, () =>
        request(app)
          .patch(`/api/v1/admin/drivers/${driver.id}/documents/DRIVING_LICENCE`)
          .send({
            status: 'APPROVED',
            side: 'BACK',
          })
      );

      const responses = await Promise.all(concurrentRequests);

      // 1. All concurrent requests must resolve cleanly with 200 OK (0 crashes, 0 unhandled rejections)
      const successResponses = responses.filter((r) => r.status === 200);
      expect(successResponses.length).toBe(5);

      // 2. All responses confirm driver activation and full compliance
      for (const res of responses) {
        expect(res.body.success).toBe(true);
        expect(res.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);
        expect(res.body.data.isFullyCompliant).toBe(true);
        expect(res.body.data.allSlotsApproved).toBe(true);
        expect(res.body.data.driverStatus).toBe(DriverStatus.ACTIVE);
      }

      // 3. Final persisted state in repository must be ACTIVE
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver).not.toBeNull();
      expect(persistedDriver?.status).toBe(DriverStatus.ACTIVE);
      expect(persistedDriver?.isActive()).toBe(true);

      // 4. Exactly 6 document entities exist in the repository (no duplicate document explosion)
      const persistedDocs = await repository.findDocumentsByDriverId(driver.id);
      expect(persistedDocs.length).toBe(6);
      expect(persistedDocs.every((d) => d.status === DriverDocumentStatus.APPROVED)).toBe(true);

      // 5. GET overview endpoint confirms 6/6 approved slots
      const overviewRes = await request(app)
        .get(`/api/v1/admin/drivers/${driver.id}/documents`)
        .expect(200);

      expect(overviewRes.body.data.compliance).toEqual({
        totalRequired: 6,
        approvedCount: 6,
        pendingCount: 0,
        rejectedCount: 0,
        missingCount: 0,
        isFullyCompliant: true,
      });
      expect(overviewRes.body.data.driver.status).toBe(DriverStatus.ACTIVE);
    });
  });

  // ============================================================================
  // Suite 6: Honeypot Bot Trap & Anti-Scraping Verification
  // ============================================================================
  describe('Suite 6: Honeypot Bot Trap & Anti-Scraping Verification', () => {
    it(
      'should trigger honeypot tarpit delay and return 401 INVALID_CREDENTIALS for all bot traps concurrently',
      async () => {
        const driver = createTestDriver();
        seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.PENDING_REVIEW);

        const botFields = [
          { field: '_hp_company_url', value: 'https://malicious-scraping-crawler.io' },
          { field: '_hp_website', value: 'https://bot-crawler-farm.net' },
          { field: '_hp_fax_number', value: '+1-800-SPAM-BOT' },
          { field: 'website_url_hp', value: 'https://honeypot-trap.org' },
        ];

        // Execute concurrently to overlap the 2,500ms tarpit delay efficiently
        const requests = botFields.map((bot) =>
          request(app)
            .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
            .send({
              status: 'APPROVED',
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

        // Verify state immunity: document was NEVER approved, remains in PENDING_REVIEW
        const docInDb = await repository.findDocumentBySlot(
          driver.id,
          DriverDocumentType.PCC,
          DriverDocumentSide.SINGLE
        );
        expect(docInDb?.status).toBe(DriverDocumentStatus.PENDING_REVIEW);

        // Verify driver status was not modified
        const driverInDb = await repository.findById(driver.id);
        expect(driverInDb?.status).toBe(DriverStatus.PENDING_ONBOARDING);
      },
      15000 // Tarpit delay tolerance
    );

    it('should strip empty honeypot fields from legitimate clients and proceed to 200 OK without delay', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.PENDING_REVIEW);

      const startTime = Date.now();
      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          _hp_company_url: '',
          _hp_website: '',
          _hp_fax_number: '',
        })
        .expect(200);

      const duration = Date.now() - startTime;

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe(DriverDocumentStatus.APPROVED);
      // Ensure no 2500ms tarpit was triggered for empty fields
      expect(duration).toBeLessThan(1500);
    });
  });
});
