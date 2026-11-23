/**
 * ==============================================================================
 * Integration Tests: Admin Statements & Invoices Export Suite
 * File: tests/integration/admin-statements.export.routes.test.ts
 *
 * Verifies:
 * - GET /api/v1/staff/statements/:id/export/pdf (Binary PDF 1.4 generation)
 * - GET /api/v1/staff/statements/:id/export/csv (RFC 4180 CSV export)
 * - GET /api/v1/staff/statements/:id/export/excel (SpreadsheetML XML Excel export)
 * - GET /api/v1/staff/statements/:id/export?format=... (Parametric export)
 * - GET /api/v1/staff/statements/export?format=... (Multi-statement batch export)
 * - Security, RBAC authentication (401, 403), and 404 handling.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { createAdminStatementsModule } from '../../src/modules/admin-statements/index.js';
import { InMemoryAdminStatementsRepository } from '../helpers/in-memory-admin-statements.repository.js';
import {
  StatementDetailWithRelations,
  CompanyBillingInfoEntity,
} from '../../src/modules/admin-statements/types/admin-statements.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Invoices & Statements Export Suite Integration Tests', () => {
  let repository: InMemoryAdminStatementsRepository;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
  const superAdminId = randomUUID();
  const companyId = randomUUID();
  const statementId = randomUUID();

  const generateAdminToken = (role = 'SUPER_ADMIN') => {
    return jwt.sign(
      {
        sub: superAdminId,
        email: 'superadmin@hired.com',
        role,
        isSuperAdmin: true,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const generateDriverToken = () => {
    return jwt.sign(
      {
        sub: 'd1111111-1111-4111-d111-111111111111',
        role: 'DRIVER',
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const sampleCompany: CompanyBillingInfoEntity = {
    id: companyId,
    companyName: 'Apex Supply Chain Solutions',
    contactPerson: 'Vikram Mehta',
    contactEmail: 'billing@apexsupply.in',
    contactPhone: '+919876543210',
    driverSplitPercent: '80',
    companySplitPercent: '20',
  };

  const sampleStatement: StatementDetailWithRelations = {
    id: statementId,
    statementNumber: 'STM-202610-0042',
    companyId: companyId,
    month: '2026-10',
    status: 'PUBLISHED',
    tripsCount: 2,
    totalTripAmount: '25000.00' as any,
    totalDriverShare: '20000.00' as any,
    totalCompanyShare: '5000.00' as any,
    totalExpenses: '350.00' as any,
    notes: 'Verified commercial logistics statement for October 2026.',
    creatorAdminId: superAdminId,
    verifierAdminId: 'a2222222-2222-4222-a222-222222222222',
    firstVerifiedAt: new Date('2026-10-25T10:00:00Z'),
    secondVerifiedAt: new Date('2026-10-26T14:30:00Z'),
    publishedAt: new Date('2026-10-26T15:00:00Z'),
    utrNumber: 'HDFC20261026009871',
    paymentDate: new Date('2026-10-27T11:00:00Z'),
    bankName: 'HDFC Corporate Banking',
    amountPaid: '25000.00' as any,
    settledAt: new Date('2026-10-27T11:00:00Z'),
    settledByAdminId: superAdminId,
    createdAt: new Date('2026-10-25T09:00:00Z'),
    updatedAt: new Date('2026-10-27T11:00:00Z'),
    company: {
      id: companyId,
      companyName: sampleCompany.companyName,
      contactPerson: sampleCompany.contactPerson,
      driverSplitPercent: sampleCompany.driverSplitPercent as any,
      companySplitPercent: sampleCompany.companySplitPercent as any,
      user: {
        email: sampleCompany.contactEmail,
        phone: sampleCompany.contactPhone,
      },
    } as any,
    creatorAdmin: {
      id: superAdminId,
      user: { email: 'superadmin@hired.com' },
    } as any,
    verifierAdmin: {
      id: 'a2222222-2222-4222-a222-222222222222',
      user: { email: 'finance.auditor@hired.com' },
    } as any,
    settledByAdmin: {
      id: superAdminId,
      user: { email: 'superadmin@hired.com' },
    } as any,
    lineItems: [
      {
        id: randomUUID(),
        statementId,
        tripId: randomUUID(),
        tripCode: 'TRP-202610-0101',
        driverId: randomUUID(),
        driverName: 'Rajesh Nair',
        driverCode: 'DRV-101',
        tripAmount: '15000.00' as any,
        driverSplitPercent: '80' as any,
        companySplitPercent: '20' as any,
        driverShare: '12000.00' as any,
        companyShare: '3000.00' as any,
        expenseAmount: '200.00' as any,
        expenses: [],
        completedAt: new Date('2026-10-12T16:00:00Z'),
        createdAt: new Date('2026-10-12T16:00:00Z'),
      },
      {
        id: randomUUID(),
        statementId,
        tripId: randomUUID(),
        tripCode: 'TRP-202610-0102',
        driverId: randomUUID(),
        driverName: 'Suresh Menon',
        driverCode: 'DRV-102',
        tripAmount: '10000.00' as any,
        driverSplitPercent: '80' as any,
        companySplitPercent: '20' as any,
        driverShare: '8000.00' as any,
        companyShare: '2000.00' as any,
        expenseAmount: '150.00' as any,
        expenses: [],
        completedAt: new Date('2026-10-18T18:30:00Z'),
        createdAt: new Date('2026-10-18T18:30:00Z'),
      },
    ],
  };

  beforeEach(() => {
    repository = new InMemoryAdminStatementsRepository();
    repository.seedCompany(sampleCompany);
    repository.seedStatements([sampleStatement]);

    const module = createAdminStatementsModule(repository);
    app = createApp({ customAdminStatementsModule: module });
  });

  describe('Security & RBAC Protection', () => {
    it('rejects unauthenticated requests to export endpoints with 401', async () => {
      const res = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export/pdf`)
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects unauthorized roles (e.g. DRIVER) with 403 Forbidden', async () => {
      const token = generateDriverToken();
      const res = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export/pdf`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Single Invoice Document Exports (PDF, CSV, Excel)', () => {
    it('GET /api/v1/staff/statements/:id/export/pdf returns a valid binary PDF 1.4 document', async () => {
      const token = generateAdminToken();
      const res = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export/pdf`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain('attachment; filename="invoice_STM-202610-0042.pdf"');
      expect(res.headers['cache-control']).toBe('no-cache');

      // Verify binary PDF magic header and trailer
      const body = res.body;
      const pdfString = Buffer.isBuffer(body) ? body.toString('utf-8') : res.text;
      expect(pdfString.startsWith('%PDF-1.4')).toBe(true);
      expect(pdfString).toContain('%%EOF');
      expect(pdfString).toContain('HireD Logistics Network');
      expect(pdfString).toContain('STM-202610-0042');
    });

    it('GET /api/v1/staff/statements/:id/export/csv returns full RFC 4180 CSV ledger with line items', async () => {
      const token = generateAdminToken();
      const res = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export/csv`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="invoice_STM-202610-0042.csv"');

      expect(res.text).toContain('"HIRED LOGISTICS NETWORK - ENTERPRISE BILLING STATEMENT"');
      expect(res.text).toContain('"Statement Number","STM-202610-0042"');
      expect(res.text).toContain('"Company Name","Apex Supply Chain Solutions"');
      expect(res.text).toContain('"Gross Freight (INR)","25000.00"');
      expect(res.text).toContain('"TRP-202610-0101"');
      expect(res.text).toContain('"Rajesh Nair"');
    });

    it('GET /api/v1/staff/statements/:id/export/excel returns formatted SpreadsheetML XML workbook', async () => {
      const token = generateAdminToken();
      const res = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export/excel`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('application/vnd.ms-excel');
      expect(res.headers['content-disposition']).toContain('attachment; filename="invoice_STM-202610-0042.xlsx"');

      expect(res.text).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(res.text).toContain('progid="Excel.Sheet"');
      expect(res.text).toContain('HireD Logistics - Enterprise Billing Statement');
      expect(res.text).toContain('Apex Supply Chain Solutions');
      expect(res.text).toContain('TRP-202610-0101');
    });

    it('GET /api/v1/staff/statements/:id/export?format=... handles format overrides gracefully', async () => {
      const token = generateAdminToken();

      // Test format=csv
      const csvRes = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export?format=csv`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');

      // Test format=excel
      const excelRes = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export?format=excel`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(excelRes.headers['content-type']).toContain('application/vnd.ms-excel');

      // Test format=pdf (default)
      const pdfRes = await request(app)
        .get(`/api/v1/staff/statements/${statementId}/export?format=pdf`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(pdfRes.headers['content-type']).toBe('application/pdf');
    });

    it('returns 404 when statement ID is not found', async () => {
      const token = generateAdminToken();
      const nonExistentId = randomUUID();

      const res = await request(app)
        .get(`/api/v1/staff/statements/${nonExistentId}/export/pdf`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Multi-Statement Batch Ledger Exports', () => {
    it('GET /api/v1/staff/statements/export?format=csv returns batch CSV ledger', async () => {
      const token = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/statements/export?format=csv')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="statements_ledger_');
      expect(res.text).toContain('"Statement Number"');
      expect(res.text).toContain('STM-202610-0042');
      expect(res.text).toContain('Apex Supply Chain Solutions');
    });

    it('GET /api/v1/staff/statements/export?format=excel returns batch Excel workbook', async () => {
      const token = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/statements/export?format=excel')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('application/vnd.ms-excel');
      expect(res.headers['content-disposition']).toContain('attachment; filename="statements_ledger_');
      expect(res.text).toContain('HireD Logistics - Monthly Invoices &amp; Statements Ledger');
      expect(res.text).toContain('STM-202610-0042');
    });
  });
});
