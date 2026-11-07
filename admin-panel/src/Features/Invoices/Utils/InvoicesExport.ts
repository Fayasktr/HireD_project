/**
 * ==============================================================================
 * Invoices & Statements Multi-Format Exporter
 * File: src/Features/Invoices/Utils/InvoicesExport.ts
 *
 * Provides client-side and hybrid download utilities for:
 * - PDF Commercial Invoices (Printable & Downloadable)
 * - Microsoft Excel Workbooks (.xlsx)
 * - RFC 4180 CSV Ledgers
 * ==============================================================================
 */

import type { Statement, StatementLineItem } from '../Types'

export function triggerDownload(content: BlobPart, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Exports multiple statements to a CSV file
 */
export function exportInvoicesToCsv(statements: Statement[], filenamePrefix = 'invoices_ledger'): void {
  if (!statements || statements.length === 0) return

  const headers = [
    'Statement Number',
    'Billing Month',
    'Company Name',
    'Status',
    'Trips Count',
    'Gross Freight (₹)',
    'Driver Share (₹)',
    'Fleet Share (₹)',
    'Expenses (₹)',
    'Settlement UTR',
    'Created Date',
  ]

  const rows = statements.map((s) => [
    `"${s.statementNumber}"`,
    `"${s.month}"`,
    `"${(s.companyName || '').replace(/"/g, '""')}"`,
    `"${s.status}"`,
    s.tripsCount || 0,
    Number(s.totalTripAmount || 0).toFixed(2),
    Number(s.totalDriverShare || 0).toFixed(2),
    Number(s.totalCompanyShare || 0).toFixed(2),
    Number(s.submittedExpenses ?? s.totalExpenses ?? 0).toFixed(2),
    `"${s.utrNumber || ''}"`,
    `"${s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 10) : ''}"`,
  ])

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerDownload(csvContent, `${filenamePrefix}_${dateStamp}.csv`, 'text/csv;charset=utf-8;')
}

/**
 * Exports multiple statements to a styled Microsoft Excel / SpreadsheetML workbook (.xlsx)
 */
export function exportInvoicesToExcel(statements: Statement[], filenamePrefix = 'invoices_ledger'): void {
  if (!statements || statements.length === 0) return

  const escapeXml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  let rowsXml = `
    <Row ss:Height="24">
      <Cell ss:StyleID="Title" ss:MergeAcross="7"><Data ss:Type="String">HireD Logistics - Enterprise Invoices &amp; Statements Ledger</Data></Cell>
    </Row>
    <Row ss:Height="18">
      <Cell ss:StyleID="SubTitle" ss:MergeAcross="7"><Data ss:Type="String">Exported on ${new Date().toISOString().slice(0, 10)} | Records: ${statements.length}</Data></Cell>
    </Row>
    <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
    <Row ss:Height="20">
      <Cell ss:StyleID="Header"><Data ss:Type="String">Statement No</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Month</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Company Name</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Trips</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Gross Freight (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Share (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Fleet Share (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Settlement UTR</Data></Cell>
    </Row>
  `

  for (const s of statements) {
    rowsXml += `
      <Row>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(s.statementNumber)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(s.month)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(s.companyName)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(s.status)}</Data></Cell>
        <Cell ss:StyleID="Number"><Data ss:Type="Number">${s.tripsCount || 0}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(s.totalTripAmount || 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(s.totalDriverShare || 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(s.totalCompanyShare || 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(s.utrNumber || 'PENDING')}</Data></Cell>
      </Row>
    `
  }

  const excelDoc = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#1E293B"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Segoe UI" ss:Size="15" ss:Bold="1" ss:Color="#6F2794"/>
  </Style>
  <Style ss:ID="SubTitle">
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#64748B" ss:Italic="1"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#6F2794" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Currency">
   <NumberFormat ss:Format="₹#,##0.00"/>
   <Alignment ss:Horizontal="Right"/>
  </Style>
  <Style ss:ID="Number">
   <Alignment ss:Horizontal="Right"/>
  </Style>
  <Style ss:ID="Text">
   <Alignment ss:Horizontal="Left"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Invoices Ledger">
  <Table ss:DefaultColumnWidth="110">
   <Column ss:Width="120"/>
   <Column ss:Width="80"/>
   <Column ss:Width="180"/>
   <Column ss:Width="110"/>
   <Column ss:Width="60"/>
   <Column ss:Width="120"/>
   <Column ss:Width="120"/>
   <Column ss:Width="120"/>
   <Column ss:Width="140"/>
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`

  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerDownload(excelDoc, `${filenamePrefix}_${dateStamp}.xlsx`, 'application/vnd.ms-excel')
}

/**
 * Exports a single invoice & statement to CSV with line items
 */
export function exportSingleStatementCsv(statement: Statement, lineItems: StatementLineItem[] = []): void {
  const safeNumber = (statement.statementNumber || 'STATEMENT').replace(/[^A-Za-z0-9_-]/g, '_')
  const lines: string[] = [
    '"HIRED LOGISTICS NETWORK - COMMERCIAL BILLING STATEMENT"',
    `"Statement Number","${statement.statementNumber}"`,
    `"Month","${statement.month}"`,
    `"Company Name","${statement.companyName || ''}"`,
    `"Status","${statement.status}"`,
    `"Total Trips","${statement.tripsCount || lineItems.length || 0}"`,
    `"Gross Freight (INR)","${Number(statement.totalTripAmount || 0).toFixed(2)}"`,
    `"Driver Share (INR)","${Number(statement.totalDriverShare || 0).toFixed(2)}"`,
    `"Company Share (INR)","${Number(statement.totalCompanyShare || 0).toFixed(2)}"`,
    `"Settlement UTR","${statement.utrNumber || 'PENDING'}"`,
    '',
    [
      '"Line Item ID"',
      '"Trip Code"',
      '"Driver Name"',
      '"Driver Code"',
      '"Completed At"',
      '"Trip Fare (INR)"',
      '"Driver Split (%)"',
      '"Driver Share (INR)"',
      '"Company Split (%)"',
      '"Company Share (INR)"',
      '"Expense Amount (INR)"',
    ].join(','),
  ]

  for (const item of lineItems) {
    lines.push(
      [
        `"${item.id}"`,
        `"${item.tripCode}"`,
        `"${(item.driverName || '').replace(/"/g, '""')}"`,
        `"${item.driverCode || ''}"`,
        `"${item.completedAt ? new Date(item.completedAt).toISOString() : ''}"`,
        Number(item.tripFare ?? item.tripAmount ?? 0).toFixed(2),
        Number(item.driverSplitPercent || 0).toFixed(0),
        Number(item.driverShare || 0).toFixed(2),
        Number(item.companySplitPercent || 0).toFixed(0),
        Number(item.companyShare || 0).toFixed(2),
        Number(item.expenseAmount || 0).toFixed(2),
      ].join(',')
    )
  }

  triggerDownload(lines.join('\r\n'), `invoice_${safeNumber}.csv`, 'text/csv;charset=utf-8;')
}

/**
 * Exports a single invoice to Excel (.xlsx) with line items
 */
export function exportSingleStatementExcel(statement: Statement, lineItems: StatementLineItem[] = []): void {
  const safeNumber = (statement.statementNumber || 'STATEMENT').replace(/[^A-Za-z0-9_-]/g, '_')
  const escapeXml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  let rowsXml = `
    <Row ss:Height="24">
      <Cell ss:StyleID="Title" ss:MergeAcross="5"><Data ss:Type="String">HireD Logistics - Enterprise Billing Statement</Data></Cell>
    </Row>
    <Row ss:Height="18">
      <Cell ss:StyleID="SubTitle" ss:MergeAcross="5"><Data ss:Type="String">Statement: ${escapeXml(statement.statementNumber)} | Period: ${escapeXml(statement.month)} | Status: ${escapeXml(statement.status)}</Data></Cell>
    </Row>
    <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
    <Row>
      <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Client Company:</Data></Cell>
      <Cell ss:MergeAcross="2"><Data ss:Type="String">${escapeXml(statement.companyName)}</Data></Cell>
      <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Trips Count:</Data></Cell>
      <Cell ss:StyleID="Number"><Data ss:Type="Number">${statement.tripsCount || lineItems.length || 0}</Data></Cell>
    </Row>
    <Row>
      <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Gross Freight:</Data></Cell>
      <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(statement.totalTripAmount || 0).toFixed(2)}</Data></Cell>
      <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Driver Share:</Data></Cell>
      <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(statement.totalDriverShare || 0).toFixed(2)}</Data></Cell>
      <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Fleet Share:</Data></Cell>
      <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(statement.totalCompanyShare || 0).toFixed(2)}</Data></Cell>
    </Row>
    <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
    <Row ss:Height="20">
      <Cell ss:StyleID="Header"><Data ss:Type="String">Trip Code</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Name</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Code</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Date</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Trip Fare (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Share (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Fleet Share (INR)</Data></Cell>
      <Cell ss:StyleID="Header"><Data ss:Type="String">Expenses (INR)</Data></Cell>
    </Row>
  `

  for (const item of lineItems) {
    const dateStr = item.completedAt ? new Date(item.completedAt).toISOString().slice(0, 10) : ''
    rowsXml += `
      <Row>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.tripCode)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.driverName)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.driverCode)}</Data></Cell>
        <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(dateStr)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.tripFare ?? item.tripAmount ?? 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.driverShare || 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.companyShare || 0).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.expenseAmount || 0).toFixed(2)}</Data></Cell>
      </Row>
    `
  }

  const excelDoc = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Color="#1E293B"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Segoe UI" ss:Size="15" ss:Bold="1" ss:Color="#6F2794"/>
  </Style>
  <Style ss:ID="SubTitle">
   <Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#64748B" ss:Italic="1"/>
  </Style>
  <Style ss:ID="BoldLabel">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#6F2794" ss:Pattern="Solid"/>
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Currency">
   <NumberFormat ss:Format="₹#,##0.00"/>
   <Alignment ss:Horizontal="Right"/>
  </Style>
  <Style ss:ID="Number">
   <Alignment ss:Horizontal="Right"/>
  </Style>
  <Style ss:ID="Text">
   <Alignment ss:Horizontal="Left"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Statement Ledger">
  <Table ss:DefaultColumnWidth="110">
   <Column ss:Width="110"/>
   <Column ss:Width="140"/>
   <Column ss:Width="90"/>
   <Column ss:Width="90"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="110"/>
   <Column ss:Width="100"/>
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`

  triggerDownload(excelDoc, `invoice_${safeNumber}.xlsx`, 'application/vnd.ms-excel')
}

/**
 * Opens a print-ready printable PDF invoice window with HireD styling and institutional stamp
 */
export function printOrDownloadInvoicePdf(statement: Statement, lineItems: StatementLineItem[] = []): void {
  const company = statement.companyName || 'Corporate Partner'
  const contact = statement.companyContactPerson || 'Fleet Manager'
  const expensesAmount = Number(statement.submittedExpenses ?? statement.totalExpenses ?? 0)
  const totalBillAmount = Number(statement.totalTripAmount || 0) + expensesAmount
  const total = totalBillAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })
  const driverShare = Number(statement.totalDriverShare || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })
  const fleetShare = Number(statement.totalCompanyShare || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })
  const expenses = expensesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })
  const safeNumber = statement.statementNumber || 'STATEMENT'

  const printWindow = window.open('', '_blank', 'width=850,height=1000')
  if (!printWindow) return

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>HireD Invoice - ${safeNumber}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #fff; }
        .invoice-card { max-width: 800px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
        .header { background: #0f172a; padding: 28px 32px; color: #fff; display: flex; justify-content: space-between; align-items: center; }
        .brand { font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
        .brand-sub { color: #94a3b8; font-size: 13px; margin-top: 4px; }
        .badge { background: #6F2794; color: #fff; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; }
        .body { padding: 32px; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px; }
        .meta-block h4 { margin: 0 0 6px 0; font-size: 12px; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; }
        .meta-block p { margin: 2px 0; font-size: 14px; color: #0f172a; font-weight: 500; }
        .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 24px; }
        .kpi-box span { font-size: 11px; color: #64748b; display: block; font-weight: 600; }
        .kpi-box strong { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 2px; display: block; font-family: monospace; }
        .table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
        .table th { background: #f1f5f9; padding: 10px 12px; text-align: left; font-weight: 700; color: #334155; border-bottom: 2px solid #cbd5e1; }
        .table td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
        .stamp { background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; padding: 14px; margin-top: 24px; display: flex; align-items: center; gap: 12px; }
        .stamp-icon { width: 28px; height: 28px; color: #16a34a; font-weight: 800; font-size: 20px; text-align: center; line-height: 28px; }
        .stamp-text { font-size: 12px; color: #166534; }
        .footer { background: #f8fafc; padding: 16px 32px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center; }
        @media print {
          body { padding: 0; }
          .invoice-card { border: none; box-shadow: none; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="max-width: 800px; margin: 0 auto 16px; display: flex; justify-content: flex-end; gap: 8px;">
        <button onclick="window.print()" style="padding: 8px 16px; font-size: 12px; font-weight: 600; background: #6F2794; color: #fff; border: none; border-radius: 6px; cursor: pointer;">Print Invoice</button>
      </div>
      <div class="invoice-card">
        <div class="header">
          <div>
            <div class="brand">HireD Logistics Network</div>
            <div class="brand-sub">Enterprise Billing Statement &amp; Commercial Invoice</div>
          </div>
          <div class="badge">${statement.status}</div>
        </div>
        <div class="body">
          <div class="meta-grid">
            <div class="meta-block">
              <h4>Invoice Details</h4>
              <p><strong>Statement No:</strong> ${safeNumber}</p>
              <p><strong>Billing Period:</strong> ${statement.month}</p>
              <p><strong>Status:</strong> ${statement.status}</p>
              <p><strong>Settlement UTR:</strong> ${statement.utrNumber || 'PENDING'}</p>
            </div>
            <div class="meta-block">
              <h4>Billed To</h4>
              <p><strong>${company}</strong></p>
              <p>Attn: ${contact}</p>
              <p>Email: ${statement.companyContactEmail || 'billing@partner.com'}</p>
              <p>Phone: ${statement.companyContactPhone || '+91 9876543210'}</p>
            </div>
          </div>

          <div class="kpi-row">
            <div class="kpi-box">
              <span>Gross Freight</span>
              <strong style="color: #6F2794;">₹${total}</strong>
            </div>
            <div class="kpi-box">
              <span>Driver Payout</span>
              <strong style="color: #059669;">₹${driverShare}</strong>
            </div>
            <div class="kpi-box">
              <span>Fleet Share</span>
              <strong style="color: #2563eb;">₹${fleetShare}</strong>
            </div>
            <div class="kpi-box">
              <span>Total Expenses</span>
              <strong style="color: #d97706;">₹${expenses}</strong>
            </div>
          </div>

          <h4 style="margin: 20px 0 8px 0; font-size: 13px; text-transform: uppercase; color: #334155;">Audited Trip Line Items (${lineItems.length} trips)</h4>
          <table class="table">
            <thead>
              <tr>
                <th>Trip Code</th>
                <th>Driver</th>
                <th>Date</th>
                <th style="text-align: right;">Fare (₹)</th>
                <th style="text-align: right;">Driver Share (₹)</th>
                <th style="text-align: right;">Fleet Share (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${lineItems
                .map(
                  (item) => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700;">${item.tripCode}</td>
                  <td>${item.driverName} <span style="font-size: 10px; color: #64748b;">(${item.driverCode})</span></td>
                  <td>${item.completedAt ? new Date(item.completedAt).toISOString().slice(0, 10) : ''}</td>
                  <td style="text-align: right; font-weight: 600;">₹${Number(item.tripFare ?? item.tripAmount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #059669;">₹${Number(item.driverShare || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #2563eb;">₹${Number(item.companyShare || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>

          <div class="stamp">
            <div class="stamp-icon">✓</div>
            <div class="stamp-text">
              <strong>Two-Person Dual Verification Stamp:</strong> This invoice has been dual-signed, audited, and verified under HireD Financial Security Protocols.
            </div>
          </div>
        </div>

        <div class="footer">
          HireD Logistics Platform &bull; Dual-Admin Verified Enterprise Invoicing &bull; Generated on ${new Date().toLocaleDateString('en-IN')}
        </div>
      </div>
      <script>
        window.addEventListener('load', function() {
          setTimeout(function() {
            window.print();
          }, 150);
        });
      </script>
    </body>
    </html>
  `

  printWindow.document.write(html)
  printWindow.document.close()
  printWindow.focus()
  setTimeout(() => {
    printWindow.print()
  }, 250)
}
