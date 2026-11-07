/**
 * invoiceDownloader.ts — Enterprise utility for downloading and printing
 * branded Tax Invoices and itemized expense sheets with the HireD logo.
 */
import type { InvoiceStatement } from './invoicesTypes';

export function downloadTripsCsv(statement: InvoiceStatement): void {
  const headers = [
    'Trip ID',
    'Date & Time',
    'Pickup Location',
    'Destination',
    'Passenger',
    'Vehicle',
    'Plate Number',
    'Driver Name',
    'Driver Phone',
    'OTP',
    'Agreed Amount (INR)',
    'Toll Expense (INR)',
    'Parking Expense (INR)',
    'Other/Permit Expense (INR)',
    'Total Driver Expenses (INR)',
    'Total Trip Amount (INR)',
    'Expense Notes',
  ];

  const rows = statement.trips.map((t) => [
    `"${t.tripCode}"`,
    `"${t.date}"`,
    `"${t.pickup.replace(/"/g, '""')}"`,
    `"${t.destination.replace(/"/g, '""')}"`,
    `"${t.passengerName.replace(/"/g, '""')}"`,
    `"${t.vehicle}"`,
    `"${t.vehiclePlate}"`,
    `"${t.driverName}"`,
    `"${t.driverPhone || ''}"`,
    `"${t.otp}"`,
    t.agreedBaseAmount.toFixed(2),
    t.expenses.toll.toFixed(2),
    t.expenses.parking.toFixed(2),
    t.expenses.permitOrOther.toFixed(2),
    t.totalExpenses.toFixed(2),
    t.tripTotal.toFixed(2),
    `"${(t.expenses.details || '').replace(/"/g, '""')}"`,
  ]);

  // Bottom totals row
  rows.push([
    '"MONTHLY TOTALS"',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    statement.breakdown.baseFare.toFixed(2),
    statement.breakdown.tollTotal.toFixed(2),
    statement.breakdown.parkingTotal.toFixed(2),
    statement.breakdown.otherExpensesTotal.toFixed(2),
    statement.breakdown.tollsParking.toFixed(2),
    statement.breakdown.totalMonthlyAmount.toFixed(2),
    `"Monthly Total (Agreed Fares + Driver Expenses): ₹${statement.netTotal.toFixed(2)}"`,
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `HireD_September_2026_Trips_Expense_Sheet.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function printOrDownloadTaxInvoice(statement: InvoiceStatement, companyName = 'ABC Technologies Pvt Ltd'): void {
  const printWindow = window.open('', '_blank', 'width=1000,height=900');
  if (!printWindow) {
    alert('Please allow popups to download and print the HireD Tax Invoice.');
    return;
  }

  const tableRowsHtml = statement.trips
    .map(
      (trip) => `
      <tr style="border-bottom: 1px solid #f1f5f9; font-size: 11px;">
        <td style="padding: 7px 8px; font-family: monospace; font-weight: 700; color: #6F2794;">${trip.tripCode}</td>
        <td style="padding: 7px 8px; color: #475569;">${trip.date}</td>
        <td style="padding: 7px 8px; color: #1e293b;">
          <strong>${trip.pickup}</strong><br/>
          <span style="color: #64748b;">→ ${trip.destination}</span>
        </td>
        <td style="padding: 7px 8px; color: #334155;">
          ${trip.vehicle}<br/>
          <span style="font-size: 10px; color: #64748b;">${trip.driverName} (${trip.vehiclePlate})</span>
        </td>
        <td style="padding: 7px 8px; text-align: right; font-weight: 600; color: #0f172a;">₹${trip.agreedBaseAmount.toLocaleString('en-IN')}.00</td>
        <td style="padding: 7px 8px; text-align: right; color: #475569;">₹${trip.expenses.toll.toLocaleString('en-IN')}.00</td>
        <td style="padding: 7px 8px; text-align: right; color: #475569;">₹${trip.expenses.parking.toLocaleString('en-IN')}.00</td>
        <td style="padding: 7px 8px; text-align: right; color: #475569;">₹${trip.expenses.permitOrOther.toLocaleString('en-IN')}.00</td>
        <td style="padding: 7px 8px; text-align: right; font-weight: 600; color: #b45309;">₹${trip.totalExpenses.toLocaleString('en-IN')}.00</td>
        <td style="padding: 7px 8px; text-align: right; font-weight: 700; color: #6F2794;">₹${trip.tripTotal.toLocaleString('en-IN')}.00</td>
      </tr>
    `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>HireD Tax Invoice — ${statement.statementCode}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
        body { padding: 36px 48px; color: #0f172a; background: #ffffff; }
        @media print {
          body { padding: 16px 24px; }
          .no-print { display: none !important; }
        }
        .invoice-card { max-width: 900px; margin: 0 auto; }
        .logo-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #6F2794; padding-bottom: 20px; margin-bottom: 24px; }
        .logo-box { display: flex; align-items: center; gap: 14px; }
        .logo-img { height: 44px; width: auto; object-fit: contain; }
        .logo-fallback-text { font-size: 28px; font-weight: 900; color: #6F2794; letter-spacing: -0.5px; }
        .invoice-badge-title { text-align: right; }
        .invoice-badge-title h1 { font-size: 20px; font-weight: 800; color: #6F2794; text-transform: uppercase; letter-spacing: 0.5px; }
        .invoice-badge-title p { font-size: 12px; color: #64748b; margin-top: 2px; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; background: #faf5ff; border: 1px solid #e9d5ff; border-radius: 10px; padding: 18px; margin-bottom: 24px; font-size: 12px; }
        .meta-col h3 { font-size: 11px; text-transform: uppercase; color: #6F2794; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.5px; }
        .meta-col p { margin: 2px 0; color: #334155; }
        .summary-banner { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
        .sum-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
        .sum-box.highlight { background: #f5f3ff; border-color: #c084fc; }
        .sum-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
        .sum-val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 4px; }
        .sum-box.highlight .sum-val { color: #6F2794; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
        th { background: #f8fafc; border-bottom: 2px solid #cbd5e1; padding: 8px; font-size: 10.5px; text-transform: uppercase; color: #475569; font-weight: 700; }
        .totals-card { background: #faf5ff; border: 1.5px solid #d8b4fe; border-radius: 10px; padding: 18px 24px; margin-bottom: 28px; }
        .totals-row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 4px 0; color: #334155; }
        .totals-row.grand { border-top: 2px solid #6F2794; margin-top: 8px; padding-top: 10px; font-size: 17px; font-weight: 800; color: #6F2794; }
        .audit-footer { border-top: 1px solid #e2e8f0; padding-top: 16px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
        .print-btn-bar { margin-bottom: 20px; display: flex; justify-content: flex-end; gap: 10px; }
        .btn-print { background: #6F2794; color: #ffffff; border: none; padding: 10px 18px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
        .btn-close { background: #e2e8f0; color: #334155; border: none; padding: 10px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px; }
      </style>
    </head>
    <body>
      <div class="invoice-card">
        <div class="print-btn-bar no-print">
          <button class="btn-print" onclick="window.print()">Print / Save PDF</button>
          <button class="btn-close" onclick="window.close()">Close Window</button>
        </div>

        <!-- HireD Logo at the very top -->
        <div class="logo-header">
          <div class="logo-box">
            <img src="/logo.svg" alt="HireD" class="logo-img" onerror="this.style.display='none'; document.getElementById('fallback-logo').style.display='block';" />
            <span id="fallback-logo" class="logo-fallback-text" style="display:none;">HireD</span>
          </div>
          <div class="invoice-badge-title">
            <h1>TAX INVOICE</h1>
            <p>Statement Code: <strong>${statement.statementCode}</strong></p>
            <p>Cycle: <strong>${statement.billingCycle}</strong></p>
          </div>
        </div>

        <!-- Supplier & Customer Details -->
        <div class="meta-grid">
          <div class="meta-col">
            <h3>Billed By (Service Provider)</h3>
            <p><strong>HireD Mobility Technologies Pvt Ltd</strong></p>
            <p>Koramangala 4th Block, Bangalore 560034, Karnataka, India</p>
            <p>GSTIN: <strong>${statement.gstin}</strong> | SAC: <strong>996601 (Passenger Transport)</strong></p>
            <p>Corporate Support: billing-finance@hiredmobility.com</p>
          </div>
          <div class="meta-col">
            <h3>Billed To (Corporate Partner)</h3>
            <p><strong>${companyName}</strong></p>
            <p>B2B Corporate Account • Tech Park Campus</p>
            <p>Customer GSTIN: <strong>${statement.gstin}</strong></p>
            <p>Due Date: <strong>October 15, 2026</strong> (Corporate Net-15)</p>
          </div>
        </div>

        <!-- 4 Summary Metrics -->
        <div class="summary-banner">
          <div class="sum-box">
            <div class="sum-label">Reconciled Trips</div>
            <div class="sum-val">${statement.reconciledTripsCount} Journeys</div>
          </div>
          <div class="sum-box">
            <div class="sum-label">Agreed Base Total</div>
            <div class="sum-val">₹${statement.breakdown.baseFare.toLocaleString('en-IN')}.00</div>
          </div>
          <div class="sum-box">
            <div class="sum-label">Driver Expenses</div>
            <div class="sum-val" style="color: #b45309;">₹${statement.breakdown.tollsParking.toLocaleString('en-IN')}.00</div>
          </div>
          <div class="sum-box highlight">
            <div class="sum-label">Monthly Invoice Total</div>
            <div class="sum-val">${statement.netTotalFormatted}</div>
          </div>
        </div>

        <!-- Itemized Trips & Driver Expenses Table -->
        <h3 style="font-size: 13px; font-weight: 800; color: #1e293b; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
          Itemized Completed Trips &amp; Driver Expenses Breakdown (September 2026)
        </h3>
        <table>
          <thead>
            <tr>
              <th style="text-align: left;">Trip ID</th>
              <th style="text-align: left;">Date &amp; Time</th>
              <th style="text-align: left;">Route (Pickup → Destination)</th>
              <th style="text-align: left;">Vehicle &amp; Chauffeur</th>
              <th style="text-align: right;">Agreed Fare</th>
              <th style="text-align: right;">Tolls</th>
              <th style="text-align: right;">Parking</th>
              <th style="text-align: right;">Other</th>
              <th style="text-align: right;">Total Exp.</th>
              <th style="text-align: right;">Trip Total</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <!-- Monthly Invoice Total Breakdown Box -->
        <div class="totals-card">
          <div class="totals-row">
            <span>Total Agreed Base Amount (by corporate contract agreement):</span>
            <span style="font-weight: 600;">₹${statement.breakdown.baseFare.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row">
            <span>Total Driver-Side Tolls Expenses:</span>
            <span>₹${statement.breakdown.tollTotal.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row">
            <span>Total Driver-Side Parking Expenses:</span>
            <span>₹${statement.breakdown.parkingTotal.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row">
            <span>Total Airport Permits &amp; Surcharge Expenses:</span>
            <span>₹${statement.breakdown.otherExpensesTotal.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row" style="font-weight: 600; color: #b45309; border-top: 1px dashed #d8b4fe; padding-top: 6px; margin-top: 4px;">
            <span>Total Driver-Side Expenses (Tolls + Parking + Other):</span>
            <span>₹${statement.breakdown.tollsParking.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row" style="font-weight: 600; color: #0f172a;">
            <span>Combined Total (Agreed Fares + Driver Expenses):</span>
            <span>₹${statement.breakdown.totalMonthlyAmount.toLocaleString('en-IN')}.00</span>
          </div>
          <div class="totals-row grand">
            <span>MONTHLY INVOICE TOTAL AMOUNT:</span>
            <span>${statement.netTotalFormatted}</span>
          </div>
        </div>

        <!-- Audit Certification & Sign-off -->
        <div class="audit-footer">
          <div>
            <strong>Dual-Admin Sign-off Verified:</strong><br/>
            ${statement.dualAdminAudit.admin1.adminName} (${statement.dualAdminAudit.admin1.role}) • ${statement.dualAdminAudit.admin1.timestampUtc}<br/>
            ${statement.dualAdminAudit.admin2.adminName} (${statement.dualAdminAudit.admin2.role}) • ${statement.dualAdminAudit.admin2.timestampUtc}
          </div>
          <div style="text-align: right;">
            <strong>Audit Verification Hash:</strong><br/>
            <span style="font-family: monospace; color: #6F2794;">${statement.dualAdminAudit.hash}</span><br/>
            <span>Bank Remittance A/C: 50200088991244 (HDFC Bank, Koramangala)</span>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

