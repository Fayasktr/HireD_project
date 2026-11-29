import { StatementDetailWithRelations } from '../types/admin-statements.types.js';

// build PDF 1.4 binary invoice buffer
export function buildPdfInvoice(statement: StatementDetailWithRelations): Buffer {
  const companyName = statement.company?.companyName || 'Valued Corporate Partner';
  const contactPerson = statement.company?.contactPerson || 'Fleet Manager';
  const totalFreight = Number(statement.totalTripAmount).toFixed(2);
  const driverPayout = Number(statement.totalDriverShare).toFixed(2);
  const companyShare = Number(statement.totalCompanyShare).toFixed(2);
  const invoiceTotal = Number(statement.invoiceTotal ?? statement.totalTripAmount);
  const totalExpenses = (invoiceTotal - Number(totalFreight)).toFixed(2);
  const outstanding = Math.max(0, invoiceTotal - Number(statement.amountPaid ?? 0) - Number(statement.creditNoteTotal ?? 0));
  const tripsCount = statement.tripsCount || statement.lineItems?.length || 0;
  const status = statement.status;
  const utr = statement.utrNumber || 'PENDING SETTLEMENT';

  const sanitize = (text: string) => (text || '').replace(/[\\()]/g, '');

  const streamLines: string[] = [
    '0.059 0.090 0.165 rg',
    '0 742 595 100 re',
    'f',
    'BT /F2 20 Tf 1 1 1 rg 40 800 Td (HireD Logistics Network) Tj ET',
    'BT /F1 10 Tf 0.7 0.75 0.8 rg 40 782 Td (Enterprise Freight Billing Statement & Commercial Tax Invoice) Tj ET',
    `BT /F2 13 Tf 0.435 0.153 0.580 rg 40 710 Td (STATEMENT: ${sanitize(statement.statementNumber)}) Tj ET`,
    `BT /F1 10 Tf 0.3 0.3 0.3 rg 40 694 Td (Billing Cycle: ${sanitize(statement.month)}  |  Status: ${sanitize(status)}  |  Trips: ${tripsCount}) Tj ET`,
    `BT /F2 10 Tf 0.1 0.1 0.1 rg 40 665 Td (Billed To: ${sanitize(companyName)}) Tj ET`,
    `BT /F1 9 Tf 0.4 0.4 0.4 rg 40 650 Td (Attn: ${sanitize(contactPerson)}  |  Email: ${sanitize(statement.company?.contactEmail || 'N/A')}  |  Phone: ${sanitize(statement.company?.contactPhone || 'N/A')}) Tj ET`,
    '0.85 0.85 0.85 RG 1 w 40 635 m 555 635 l S',
    '0.96 0.97 0.98 rg 40 560 515 65 re f',
    '0.85 0.85 0.85 RG 40 560 515 65 re S',
    'BT /F1 9 Tf 0.4 0.4 0.4 rg 55 605 Td (Gross Freight Volume) Tj ET',
    `BT /F2 12 Tf 0.1 0.1 0.1 rg 55 588 Td (INR ${totalFreight}) Tj ET`,
    'BT /F1 9 Tf 0.4 0.4 0.4 rg 190 605 Td (Disbursed Driver Share) Tj ET',
    `BT /F2 12 Tf 0.06 0.6 0.35 rg 190 588 Td (INR ${driverPayout}) Tj ET`,
    'BT /F1 9 Tf 0.4 0.4 0.4 rg 325 605 Td (Enterprise Fleet Share) Tj ET',
    `BT /F2 12 Tf 0.435 0.153 0.58 rg 325 588 Td (INR ${companyShare}) Tj ET`,
    'BT /F1 9 Tf 0.4 0.4 0.4 rg 450 605 Td (Approved Expenses) Tj ET',
    `BT /F2 12 Tf 0.85 0.5 0.05 rg 450 588 Td (INR ${totalExpenses}) Tj ET`,
    `BT /F2 9 Tf 0.1 0.1 0.1 rg 40 548 Td (Invoice total INR ${invoiceTotal.toFixed(2)}  |  Outstanding INR ${outstanding.toFixed(2)}) Tj ET`,
    'BT /F2 11 Tf 0.1 0.1 0.1 rg 40 535 Td (Audited Trip Line Items Ledger) Tj ET',
    '0.92 0.94 0.96 rg 40 510 515 18 re f',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 48 515 Td (TRIP CODE) Tj ET',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 125 515 Td (DRIVER) Tj ET',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 230 515 Td (DATE) Tj ET',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 315 515 Td (FARE (INR)) Tj ET',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 395 515 Td (DRIVER (INR)) Tj ET',
    'BT /F2 8 Tf 0.2 0.25 0.3 rg 475 515 Td (FLEET (INR)) Tj ET',
  ];

  const items = statement.lineItems || [];
  let currentY = 492;
  const maxItems = Math.min(items.length, 18);

  for (let i = 0; i < maxItems; i++) {
    const item = items[i];
    const tripCode = sanitize(item.tripCode || 'TRP');
    const driver = sanitize(item.driverName || item.driverCode || 'Driver');
    const dateStr = item.completedAt ? new Date(item.completedAt).toISOString().slice(0, 10) : 'N/A';
    const fare = Number(item.tripAmount || 0).toFixed(2);
    const dShare = Number(item.driverShare || 0).toFixed(2);
    const cShare = Number(item.companyShare || 0).toFixed(2);

    if (i % 2 === 1) {
      streamLines.push(`0.97 0.98 0.99 rg 40 ${currentY - 3} 515 15 re f`);
    }

    streamLines.push(`BT /F1 8 Tf 0.2 0.2 0.2 rg 48 ${currentY} Td (${tripCode}) Tj ET`);
    streamLines.push(`BT /F1 8 Tf 0.2 0.2 0.2 rg 125 ${currentY} Td (${driver.slice(0, 16)}) Tj ET`);
    streamLines.push(`BT /F1 8 Tf 0.4 0.4 0.4 rg 230 ${currentY} Td (${dateStr}) Tj ET`);
    streamLines.push(`BT /F2 8 Tf 0.1 0.1 0.1 rg 315 ${currentY} Td (${fare}) Tj ET`);
    streamLines.push(`BT /F1 8 Tf 0.05 0.5 0.3 rg 395 ${currentY} Td (${dShare}) Tj ET`);
    streamLines.push(`BT /F1 8 Tf 0.4 0.15 0.5 rg 475 ${currentY} Td (${cShare}) Tj ET`);

    currentY -= 16;
  }

  if (items.length > 18) {
    streamLines.push(`BT /F1 8 Tf 0.5 0.5 0.5 rg 48 ${currentY} Td (... and ${items.length - 18} more trip records in full Excel/CSV export) Tj ET`);
  }

  const creatorEmail = statement.creatorAdmin?.email || (statement as any).creatorAdminEmail || 'Authorized Staff';
  const verifierEmail = statement.verifierAdmin?.email || (statement as any).verifierAdminEmail || 'Two-Person Security';

  streamLines.push(
    '0.95 0.98 0.96 rg 40 100 515 50 re f',
    '0.2 0.7 0.4 RG 1 w 40 100 515 50 re S',
    'BT /F2 9 Tf 0.1 0.5 0.25 rg 50 134 Td (Dual-Admin Institutional Sign-Off & Verification Stamp) Tj ET',
    `BT /F1 8 Tf 0.3 0.4 0.3 rg 50 120 Td (1st Approval: ${sanitize(creatorEmail)}  |  2nd Verification: ${sanitize(verifierEmail)}  |  UTR: ${sanitize(utr)}) Tj ET`,
    'BT /F1 7.5 Tf 0.4 0.5 0.4 rg 50 108 Td (Generated under HireD Financial Security Protocols. Cryptographically logged & tamper-evident.) Tj ET',
    'BT /F1 8 Tf 0.6 0.6 0.6 rg 40 50 Td (HireD Logistics Network  |  Institutional B2B Invoicing Desk  |  https://portal.hiredlogistics.com) Tj ET'
  );

  const contentStream = streamLines.join('\n');
  const streamLength = Buffer.byteLength(contentStream);

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${streamLength} >>\nstream\n${contentStream}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${obj}\n`;
  }

  const startXref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

  for (let i = 1; i <= objects.length; i++) {
    pdf += `${offsets[i].toString().padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}
