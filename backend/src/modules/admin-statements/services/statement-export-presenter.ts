import { StatementDetailWithRelations } from '../types/admin-statements.types.js';
import { buildPdfInvoice } from './statement-pdf-invoice.builder.js';

export interface IStatementExportPresenter {
  generatePdfInvoice(statement: StatementDetailWithRelations): Buffer;
  generateCsvInvoice(statement: StatementDetailWithRelations): string;
  generateExcelInvoice(statement: StatementDetailWithRelations): string;
  generateStatementsListCsv(statements: StatementDetailWithRelations[]): string;
  generateStatementsListExcel(statements: StatementDetailWithRelations[]): string;
}

const escapeXml = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// wrap rows and column widths in SpreadsheetML workbook XML
function wrapSpreadsheetWorkbook(sheetName: string, columnWidths: number[], rowsXml: string): string {
  const columnsXml = columnWidths.map((w) => `<Column ss:Width="${w}"/>`).join('\n   ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#1E293B"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Calibri" ss:Size="16" ss:Bold="1" ss:Color="#6F2794"/>
  </Style>
  <Style ss:ID="SubTitle">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#64748B" ss:Italic="1"/>
  </Style>
  <Style ss:ID="BoldLabel">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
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
 <Worksheet ss:Name="${sheetName}">
  <Table ss:DefaultColumnWidth="110">
   ${columnsXml}
   ${rowsXml}
  </Table>
 </Worksheet>
</Workbook>`;
}

export class StatementExportPresenter implements IStatementExportPresenter {
  // generate binary PDF 1.4 invoice
  public generatePdfInvoice(statement: StatementDetailWithRelations): Buffer {
    return buildPdfInvoice(statement);
  }

  // generate RFC 4180 CSV export for a single statement
  public generateCsvInvoice(statement: StatementDetailWithRelations): string {
    const lines: string[] = [
      '"HIRED LOGISTICS NETWORK - ENTERPRISE BILLING STATEMENT"',
      `"Statement Number","${statement.statementNumber}"`,
      `"Billing Month","${statement.month}"`,
      `"Company Name","${statement.company?.companyName || 'Valued Corporate Partner'}"`,
      `"Status","${statement.status}"`,
      `"Total Trips","${statement.tripsCount}"`,
      `"Gross Freight (INR)","${Number(statement.totalTripAmount).toFixed(2)}"`,
      `"Driver Share (INR)","${Number(statement.totalDriverShare).toFixed(2)}"`,
      `"Fleet Share (INR)","${Number(statement.totalCompanyShare).toFixed(2)}"`,
      `"Total Expenses (INR)","${(Number(statement.invoiceTotal ?? statement.totalTripAmount) - Number(statement.totalTripAmount)).toFixed(2)}"`,
      `"Invoice Total (INR)","${Number(statement.invoiceTotal ?? statement.totalTripAmount).toFixed(2)}"`,
      `"Payments Received (INR)","${Number(statement.amountPaid ?? 0).toFixed(2)}"`,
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
        '"Expenses (INR)"',
      ].join(','),
    ];

    for (const item of statement.lineItems || []) {
      lines.push(
        [
          `"${item.id}"`,
          `"${item.tripCode}"`,
          `"${(item.driverName || '').replace(/"/g, '""')}"`,
          `"${item.driverCode || ''}"`,
          `"${item.completedAt ? new Date(item.completedAt).toISOString() : ''}"`,
          Number(item.tripAmount || 0).toFixed(2),
          Number(item.driverSplitPercent || 0).toFixed(0),
          Number(item.driverShare || 0).toFixed(2),
          Number(item.companySplitPercent || 0).toFixed(0),
          Number(item.companyShare || 0).toFixed(2),
          Number(item.expenseAmount || 0).toFixed(2),
        ].join(',')
      );
    }

    return lines.join('\r\n');
  }

  // generate Excel SpreadsheetML XML workbook for a single statement
  public generateExcelInvoice(statement: StatementDetailWithRelations): string {
    const company = statement.company?.companyName || 'Corporate Partner';
    const totalAmount = Number(statement.totalTripAmount).toFixed(2);
    const driverShare = Number(statement.totalDriverShare).toFixed(2);
    const companyShare = Number(statement.totalCompanyShare).toFixed(2);
    const expenses = (Number(statement.invoiceTotal ?? statement.totalTripAmount) - Number(statement.totalTripAmount)).toFixed(2);

    let rowsXml = `
      <Row ss:Height="24">
        <Cell ss:StyleID="Title" ss:MergeAcross="5"><Data ss:Type="String">HireD Logistics - Enterprise Billing Statement</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:StyleID="SubTitle" ss:MergeAcross="5"><Data ss:Type="String">Statement No: ${escapeXml(statement.statementNumber)} | Month: ${escapeXml(statement.month)} | Status: ${escapeXml(statement.status)}</Data></Cell>
      </Row>
      <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
      <Row>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Client Company:</Data></Cell>
        <Cell ss:MergeAcross="2"><Data ss:Type="String">${escapeXml(company)}</Data></Cell>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Completed Trips:</Data></Cell>
        <Cell ss:StyleID="Number"><Data ss:Type="Number">${statement.tripsCount}</Data></Cell>
      </Row>
      <Row>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Gross Freight:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${totalAmount}</Data></Cell>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Driver Share:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${driverShare}</Data></Cell>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Fleet Share:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${companyShare}</Data></Cell>
      </Row>
      <Row>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Expenses:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${expenses}</Data></Cell>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Bank UTR:</Data></Cell>
        <Cell ss:MergeAcross="2"><Data ss:Type="String">${escapeXml(statement.utrNumber || 'PENDING')}</Data></Cell>
      </Row>
      <Row>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Invoice Total:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(statement.invoiceTotal ?? statement.totalTripAmount).toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="BoldLabel"><Data ss:Type="String">Payments Received:</Data></Cell>
        <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(statement.amountPaid ?? 0).toFixed(2)}</Data></Cell>
      </Row>
      <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
      <Row ss:Height="20">
        <Cell ss:StyleID="Header"><Data ss:Type="String">Trip Code</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Name</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Code</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Completed Date</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Trip Fare (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Share (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Fleet Share (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Expenses (INR)</Data></Cell>
      </Row>
    `;

    for (const item of statement.lineItems || []) {
      const dateStr = item.completedAt ? new Date(item.completedAt).toISOString().slice(0, 10) : '';
      rowsXml += `
        <Row>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.tripCode)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.driverName)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(item.driverCode)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(dateStr)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.tripAmount || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.driverShare || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.companyShare || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(item.expenseAmount || 0).toFixed(2)}</Data></Cell>
        </Row>
      `;
    }

    return wrapSpreadsheetWorkbook('Invoice Breakdown', [100, 140, 90, 100, 110, 110, 110, 100], rowsXml);
  }

  // generate CSV export for statements collection
  public generateStatementsListCsv(statements: StatementDetailWithRelations[]): string {
    const lines: string[] = [
      [
        '"Statement ID"',
        '"Statement Number"',
        '"Billing Month"',
        '"Company ID"',
        '"Company Name"',
        '"Status"',
        '"Trips Count"',
        '"Gross Freight (INR)"',
        '"Driver Share (INR)"',
        '"Company Share (INR)"',
        '"Expenses (INR)"',
        '"UTR Number"',
        '"Created Date"',
      ].join(','),
    ];

    for (const stmt of statements) {
      lines.push(
        [
          `"${stmt.id}"`,
          `"${stmt.statementNumber}"`,
          `"${stmt.month}"`,
          `"${stmt.companyId}"`,
          `"${(stmt.company?.companyName || (stmt as any).companyName || '').replace(/"/g, '""')}"`,
          `"${stmt.status}"`,
          stmt.tripsCount || 0,
          Number(stmt.totalTripAmount || 0).toFixed(2),
          Number(stmt.totalDriverShare || 0).toFixed(2),
          Number(stmt.totalCompanyShare || 0).toFixed(2),
          Number(stmt.totalExpenses || 0).toFixed(2),
          `"${stmt.utrNumber || ''}"`,
          `"${stmt.createdAt ? new Date(stmt.createdAt).toISOString().slice(0, 10) : ''}"`,
        ].join(',')
      );
    }

    return lines.join('\r\n');
  }

  // generate Excel XML workbook for statements collection
  public generateStatementsListExcel(statements: StatementDetailWithRelations[]): string {
    let rowsXml = `
      <Row ss:Height="24">
        <Cell ss:StyleID="Title" ss:MergeAcross="6"><Data ss:Type="String">HireD Logistics - Monthly Invoices &amp; Statements Ledger</Data></Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:StyleID="SubTitle" ss:MergeAcross="6"><Data ss:Type="String">Exported on ${new Date().toISOString().slice(0, 10)} | Total Records: ${statements.length}</Data></Cell>
      </Row>
      <Row><Cell><Data ss:Type="String"></Data></Cell></Row>
      <Row ss:Height="20">
        <Cell ss:StyleID="Header"><Data ss:Type="String">Statement No</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Month</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Company Name</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Trips</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Total Freight (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Driver Share (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Fleet Share (INR)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Settlement UTR</Data></Cell>
      </Row>
    `;

    for (const stmt of statements) {
      const company = stmt.company?.companyName || (stmt as any).companyName || 'Corporate Partner';
      rowsXml += `
        <Row>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(stmt.statementNumber)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(stmt.month)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(company)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(stmt.status)}</Data></Cell>
          <Cell ss:StyleID="Number"><Data ss:Type="Number">${stmt.tripsCount || 0}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(stmt.totalTripAmount || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(stmt.totalDriverShare || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Currency"><Data ss:Type="Number">${Number(stmt.totalCompanyShare || 0).toFixed(2)}</Data></Cell>
          <Cell ss:StyleID="Text"><Data ss:Type="String">${escapeXml(stmt.utrNumber || 'PENDING')}</Data></Cell>
        </Row>
      `;
    }

    return wrapSpreadsheetWorkbook('Invoices &amp; Statements', [120, 80, 160, 110, 70, 120, 120, 120, 140], rowsXml);
  }
}
