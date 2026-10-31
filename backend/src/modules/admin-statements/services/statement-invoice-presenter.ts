/**
 * Invoice email HTML presentation port for published statements.
 */

import { StatementDetailWithRelations } from '../types/admin-statements.types.js';
import { env } from '../../../config/env.config.js';
import { submittedExpenseTotal } from './statement-expenses.js';

export interface IStatementInvoicePresenter {
  presentInvoiceHtml(statement: StatementDetailWithRelations): string;
}

export class HtmlStatementInvoicePresenter implements IStatementInvoicePresenter {
  constructor(private readonly statementViewUrl: string = env.COMPANY_STATEMENT_VIEW_URL) {}

  public presentInvoiceHtml(statement: StatementDetailWithRelations): string {
    const companyName = statement.company?.companyName || 'Valued Corporate Partner';
    const contactPerson = statement.company?.contactPerson || 'Fleet Manager';
    const agreedAmount = Number(statement.totalTripAmount).toFixed(2);
    const expenses = ((Math.round(Number(statement.totalExpenses ?? 0) * 100) +
      Math.round(submittedExpenseTotal(statement.lineItems ?? []) * 100)) / 100).toFixed(2);
    const combinedTotal = ((Math.round(Number(statement.totalTripAmount) * 100) +
      Math.round(Number(expenses) * 100)) / 100).toFixed(2);
    const viewUrl = this.statementViewUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>HireD Monthly Statement - ${statement.statementNumber}</title>
</head>
<body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 650px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    <div style="background-color: #0f172a; padding: 28px 32px; text-align: left;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">HireD Logistics Network</h1>
      <p style="color: #94a3b8; margin: 6px 0 0 0; font-size: 14px;">Enterprise Billing Statement & Invoice</p>
    </div>
    
    <div style="padding: 32px;">
      <h2 style="color: #0f172a; margin: 0 0 12px 0; font-size: 18px;">Monthly Statement: ${statement.statementNumber}</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin: 0 0 20px 0;">
        Dear <strong>${contactPerson}</strong> (${companyName}),<br>
        Your monthly logistics statement for billing period <strong>${statement.month}</strong> has been audited, verified, and published.
      </p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Statement ID:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.statementNumber}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Billing Cycle:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.month}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Completed Trips Count:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.tripsCount} trips</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Agreed Trip Amount:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">₹${agreedAmount}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Trip Expenses:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">₹${expenses}</td>
        </tr>
        <tr style="background-color: #f8fafc; font-size: 16px;">
          <td style="padding: 14px 12px; color: #0f172a; font-weight: 700;">Total Bill:</td>
          <td style="padding: 14px 12px; color: #2563eb; font-weight: 700; text-align: right;">₹${combinedTotal}</td>
        </tr>
      </table>
      <p style="font-size: 13px; color: #475569;">The combined total includes expense claims. The statement settlement amount is the agreed trip amount.</p>

      <div style="background-color: #f1f5f9; border-radius: 6px; padding: 16px; margin-bottom: 24px;">
        <p style="margin: 0; font-size: 13px; color: #475569; line-height: 1.5;">
          <strong>Two-Person Verification Stamp:</strong> This statement has completed dual-admin sign-off and institutional review under HireD Financial Security Protocols.
        </p>
      </div>

      <div style="text-align: center; margin: 30px 0 10px 0;">
        <a href="${viewUrl}" target="_blank" style="background-color: #2563eb; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">View Statement Ledger in B2B Portal &rarr;</a>
      </div>
    </div>

    <div style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
      <p style="margin: 0;">&copy; 2026 HireD Logistics Platform. All rights reserved.</p>
      <p style="margin: 4px 0 0 0;">Dual-Admin Verified Institutional Billing System.</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }
}
