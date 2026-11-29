import { describe, expect, it } from 'vitest';
import { HtmlStatementInvoicePresenter } from '../../src/modules/admin-statements/services/statement-invoice-presenter.js';
import type { StatementDetailWithRelations } from '../../src/modules/admin-statements/types/admin-statements.types.js';

describe('statement invoice email', () => {
  it('uses the configured statement URL and escapes it for the HTML attribute', () => {
    const presenter = new HtmlStatementInvoicePresenter('https://example.com/invoices?a=1&b=2');
    const html = presenter.presentInvoiceHtml({
      statementNumber: 'INV-1', month: '2026-10', tripsCount: 1,
      totalTripAmount: '100', totalDriverShare: '80', totalCompanyShare: '20',
      company: { companyName: 'Example', contactPerson: 'Contact' },
    } as StatementDetailWithRelations);
    expect(html).toContain('href="https://example.com/invoices?a=1&amp;b=2"');
  });
});

it('shows agreed trip amounts and approved expenses without share amounts', () => {
  const presenter = new HtmlStatementInvoicePresenter('https://example.com/invoices');
  const html = presenter.presentInvoiceHtml({
    statementNumber: 'INV-1', month: '2026-10', tripsCount: 1,
    totalTripAmount: '100.25', totalExpenses: '15.50', invoiceTotal: '115.75', totalDriverShare: '80', totalCompanyShare: '20',
    company: { companyName: 'Example', contactPerson: 'Contact' },
    lineItems: [{ expenses: [{ status: 'SUBMITTED', amount: '1300' }, { status: 'REJECTED', amount: '25' }] }],
  } as StatementDetailWithRelations);
  expect(html).toContain('Agreed Trip Amount:');
  expect(html).toContain('₹100.25');
  expect(html).toContain('Trip Expenses:');
  expect(html).toContain('₹15.50');
  expect(html).toContain('Total Bill:');
  expect(html).toContain('₹115.75');
  expect(html).not.toContain('Approved Trip Expenses:');
  expect(html).not.toContain('Submitted Trip Expenses');
  expect(html).not.toContain('Driver Disbursed Share');
  expect(html).not.toContain('Enterprise Fleet Revenue Share');
});
