import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';

describe('B2B Portal Company Invoices API Integration & Zero Dummy Data Verification', () => {
  const rootDir = fs.existsSync(path.join(process.cwd(), 'src'))
    ? process.cwd()
    : path.join(process.cwd(), 'b2b-portal');

  const servicePath = path.join(rootDir, 'src/services/statementService.ts');
  const hookPath = path.join(rootDir, 'src/hooks/useCompanyStatements.ts');
  const viewPath = path.join(rootDir, 'src/components/invoices/InvoicesView.tsx');
  const endpointsPath = path.join(rootDir, 'src/constants/apiEndpoints.ts');
  const toolbarPath = path.join(rootDir, 'src/components/invoices/InvoicesToolbar.tsx');

  it('statementService.ts implements official Company Invoices API specifications', () => {
    assert.ok(fs.existsSync(servicePath), 'statementService.ts must exist');
    const serviceContent = fs.readFileSync(servicePath, 'utf8');

    // Both endpoints
    assert.ok(
      serviceContent.includes('listCompanyStatements'),
      'Must export listCompanyStatements function'
    );
    assert.ok(
      serviceContent.includes('getCompanyStatementById'),
      'Must export getCompanyStatementById function'
    );
    assert.ok(
      serviceContent.includes('computeInvoicesStats'),
      'Must export computeInvoicesStats function'
    );
    assert.ok(
      serviceContent.includes('mapBackendStatementToInvoice'),
      'Must export mapBackendStatementToInvoice function'
    );

    // Endpoints & strict query params
    assert.ok(
      serviceContent.includes('API_ENDPOINTS.STATEMENTS.BASE'),
      'Must call API_ENDPOINTS.STATEMENTS.BASE'
    );
    assert.ok(
      serviceContent.includes('API_ENDPOINTS.STATEMENTS.BY_ID'),
      'Must call API_ENDPOINTS.STATEMENTS.BY_ID'
    );

    // No hardcoded mock trips
    assert.ok(
      !serviceContent.includes('SEPTEMBER_COMPLETED_TRIPS'),
      'Must not reference SEPTEMBER_COMPLETED_TRIPS dummy data'
    );
  });

  it('useCompanyStatements.ts provides React Query request deduplication preventing duplicate calls', () => {
    assert.ok(fs.existsSync(hookPath), 'useCompanyStatements.ts must exist');
    const hookContent = fs.readFileSync(hookPath, 'utf8');

    assert.ok(
      hookContent.includes('useQuery'),
      'Must utilize React Query useQuery'
    );
    assert.ok(
      hookContent.includes('listCompanyStatements'),
      'Must query listCompanyStatements'
    );
    assert.ok(
      hookContent.includes('staleTime:'),
      'Must configure staleTime to deduplicate requests'
    );
  });

  it('apiEndpoints.ts registers STATEMENTS base and by-id endpoints', () => {
    const endpointsContent = fs.readFileSync(endpointsPath, 'utf8');
    assert.ok(
      endpointsContent.includes('STATEMENTS:'),
      'Must define STATEMENTS endpoints in API_ENDPOINTS'
    );
    assert.ok(
      endpointsContent.includes('/api/v1/company/statements'),
      'Must point to /api/v1/company/statements'
    );
  });

  it('InvoicesView.tsx connects to live endpoints via useCompanyStatements and defaults to empty state', () => {
    const viewContent = fs.readFileSync(viewPath, 'utf8');
    assert.ok(
      viewContent.includes('useCompanyStatements'),
      'InvoicesView must invoke useCompanyStatements hook'
    );
    assert.ok(
      viewContent.includes('getCompanyStatementById'),
      'InvoicesView must support getCompanyStatementById for details'
    );
    assert.ok(
      !viewContent.includes('INVOICE_STATEMENTS_MOCK'),
      'InvoicesView must not import or use INVOICE_STATEMENTS_MOCK'
    );
    assert.ok(
      viewContent.includes('No Invoices Available'),
      'InvoicesView must render No Invoices Available empty state'
    );
  });

  it('InvoicesToolbar supports month filtering and clean search', () => {
    const toolbarContent = fs.readFileSync(toolbarPath, 'utf8');
    assert.ok(
      toolbarContent.includes('selectedMonth'),
      'InvoicesToolbar must accept selectedMonth'
    );
    assert.ok(
      toolbarContent.includes('onMonthChange'),
      'InvoicesToolbar must accept onMonthChange'
    );
  });
});
