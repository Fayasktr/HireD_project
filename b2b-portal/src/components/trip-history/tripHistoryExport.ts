/**
 * Trip History — Export & File Serialization Utilities
 * Adheres to SRP: Separates CSV/Report generation and browser print/downloads from UI components.
 */
import type { HistoryTrip } from './tripHistoryTypes';
import {
  formatINR,
  getApproxKilometers,
  calculateIncidentalExpenses,
} from './tripHistoryUtils';
import {
  TRIP_CATEGORY_META,
  B2B_TRIP_CATEGORIES,
  type B2BTripCategory,
} from '../../constants/tripCategories';
import { ORDER_STATUS } from '../../constants/orderStatuses';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveTripCategoryDisplay(trip: HistoryTrip): string {
  const upper = String(trip.category || '').toUpperCase();
  if ((B2B_TRIP_CATEGORIES as readonly string[]).includes(upper)) {
    const meta = TRIP_CATEGORY_META[upper as B2BTripCategory];
    const title =
      meta.id === 'DELIVERY'
        ? 'Vehicle Delivery'
        : meta.id === 'RETURN'
          ? 'Vehicle Return'
          : meta.label;
    return `${title} · ${meta.shortTag}`;
  }
  return trip.categoryDisplay || 'Corporate Journey';
}

export function resolveTripStartAndEnd(trip: HistoryTrip): {
  startedAt: string;
  completedAt: string;
} {
  const scheduledMilestone = trip.milestones.find((m) =>
    m.event.toLowerCase().includes('scheduled')
  );
  const completedMilestone = trip.milestones.find((m) =>
    m.event.toLowerCase().includes('completed')
  );
  return {
    startedAt: scheduledMilestone?.time || trip.origin.time || trip.dateLabel || '—',
    completedAt: completedMilestone?.time || trip.destination.time || trip.dateLabel || '—',
  };
}

/**
 * Serializes trip ledger into CSV format and triggers browser download.
 */
export function exportTripsToCsv(trips: HistoryTrip[]): void {
  const headers = [
    'Trip ID',
    'Category',
    'Date',
    'Passenger',
    'Driver',
    'Vehicle',
    'Base Fare',
    'Total Reconciled',
    'Status',
    'OTP Verified',
  ];

  const rows = trips.map((t) => [
    `"${t.refCode}"`,
    `"${t.categoryDisplay}"`,
    `"${t.dateLabel}"`,
    `"${t.passenger.name}"`,
    `"${t.driver.name}"`,
    `"${t.vehicle.name} [${t.vehicle.plate}]"`,
    t.fareBase,
    t.fareTotal,
    `"${ORDER_STATUS.COMPLETED}"`,
    `"YES [${t.otpCode}]"`,
  ]);

  const csvContent =
    'data:text/csv;charset=utf-8,' +
    [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    `HireD_Trip_History_Report_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates an official text audit dossier file and triggers browser download.
 */
export function downloadTripDossierTxt(trip: HistoryTrip): void {
  const { startedAt, completedAt } = resolveTripStartAndEnd(trip);
  const { incidentalExpenses, totalAmount: totalExpenses } =
    calculateIncidentalExpenses(trip.expenses, trip.fareTotal, trip.fareBase);

  const expenseLines =
    incidentalExpenses.length > 0
      ? incidentalExpenses
          .map(
            (e) =>
              `  - ${e.label}: ${formatINR(e.amount)}${e.note ? ` (${e.note})` : ''}`
          )
          .join('\n')
      : '  - None';

  const content =
    `HireD Trip Completion Report\n` +
    `Order: ${trip.refCode}\n` +
    `Journey: ${resolveTripCategoryDisplay(trip)}\n` +
    `Date: ${trip.dateLabel}\n` +
    `Started: ${startedAt}\n` +
    `Completed: ${completedAt}\n` +
    `Pickup: ${trip.origin.address}\n` +
    `Destination: ${trip.destination.address}\n` +
    `Distance: ${getApproxKilometers(trip.routeBadge)}\n` +
    `Driver: ${trip.driver.name}\n` +
    `Vehicle: ${trip.vehicle.name} (${trip.vehicle.plate})\n` +
    `Base Fare: ${formatINR(trip.fareBase)}\n` +
    `Expenses:\n${expenseLines}\n` +
    `Total Expenses: ${formatINR(totalExpenses)}\n` +
    `Total Amount: ${formatINR(trip.fareTotal)}\n`;

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${trip.refCode.replace(/^#/, '')}_completion_report.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Builds a self-contained single-page A4 HTML document for the Trip Completion Report.
 */
export function buildTripCompletionReportHtml(trip: HistoryTrip): string {
  const { startedAt, completedAt } = resolveTripStartAndEnd(trip);
  const { incidentalExpenses, totalAmount: totalExpenses } =
    calculateIncidentalExpenses(trip.expenses, trip.fareTotal, trip.fareBase);

  const expensesRows =
    incidentalExpenses.length > 0
      ? incidentalExpenses
          .map(
            (exp) => `
          <tr>
            <td>
              <div class="exp-name">${escapeHtml(exp.label)}</div>
              ${exp.note ? `<div class="exp-note">${escapeHtml(exp.note)}</div>` : ''}
            </td>
            <td class="num">${escapeHtml(formatINR(exp.amount))}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="2" class="muted">No additional trip expenses</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Trip Completion Report - ${escapeHtml(trip.refCode)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      padding: 8px 0;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 14px;
      border-bottom: 2px solid #6F2794;
      margin-bottom: 16px;
    }
    .brand { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #6F2794; }
    .title { font-size: 20px; font-weight: 800; margin: 4px 0 2px; color: #0f172a; }
    .sub { font-size: 12px; color: #475569; }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #047857;
      font-size: 11px;
      font-weight: 700;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px;
      background: #f8fafc;
    }
    .box-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #64748b;
      margin-bottom: 6px;
    }
    .val { font-size: 12.5px; font-weight: 600; color: #0f172a; line-height: 1.45; }
    .subval { font-size: 11.5px; color: #475569; margin-top: 2px; }
    .route-box {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 16px;
    }
    .route-item { margin-bottom: 10px; }
    .route-item:last-child { margin-bottom: 0; }
    .table-box {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { padding: 9px 12px; text-align: left; border-bottom: 1px solid #f1f5f9; }
    th { background: #f8fafc; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    td.num, th.num { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; }
    .exp-name { font-weight: 600; color: #1e293b; }
    .exp-note { font-size: 11px; color: #64748b; margin-top: 2px; }
    .muted { color: #64748b; font-style: italic; text-align: center; }
    .total-row td { background: #fbf8fd; border-top: 1.5px solid #d8b4fe; font-weight: 800; color: #6F2794; font-size: 14px; }
    .footer { margin-top: 18px; font-size: 10.5px; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">HireD Corporate Fleet</div>
        <div class="title">Trip Completion Report</div>
        <div class="sub">${escapeHtml(trip.refCode)} &bull; ${escapeHtml(resolveTripCategoryDisplay(trip))}</div>
      </div>
      <div style="text-align: right;">
        <span class="badge">Completed</span>
        <div class="sub" style="margin-top: 6px;">${escapeHtml(trip.dateLabel)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="box">
        <div class="box-title">Schedule &amp; Completion</div>
        <div class="val">Started: ${escapeHtml(startedAt)}</div>
        <div class="subval">Completed: ${escapeHtml(completedAt)}</div>
        <div class="subval">Distance: ${escapeHtml(getApproxKilometers(trip.routeBadge))}</div>
      </div>
      <div class="box">
        <div class="box-title">Vehicle &amp; Driver</div>
        <div class="val">${escapeHtml(trip.driver.name)}</div>
        <div class="subval">${escapeHtml(trip.vehicle.name)} &bull; ${escapeHtml(trip.vehicle.plate)}</div>
        <div class="subval">${escapeHtml(trip.vehicle.category)}</div>
      </div>
    </div>

    <div class="route-box">
      <div class="box-title">Route Details</div>
      <div class="route-item">
        <div class="subval" style="font-weight: 700; color: #6F2794;">Pickup Location</div>
        <div class="val">${escapeHtml(trip.origin.address)}</div>
      </div>
      <div class="route-item">
        <div class="subval" style="font-weight: 700; color: #059669;">Destination</div>
        <div class="val">${escapeHtml(trip.destination.address)}</div>
      </div>
    </div>

    <div class="table-box">
      <table>
        <thead>
          <tr>
            <th>Fare &amp; Expense Breakdown</th>
            <th class="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Base Fare</strong></td>
            <td class="num">${escapeHtml(formatINR(trip.fareBase))}</td>
          </tr>
          ${expensesRows}
          <tr>
            <td><strong>Total Trip Expenses</strong></td>
            <td class="num">${escapeHtml(formatINR(totalExpenses))}</td>
          </tr>
          <tr class="total-row">
            <td>Total Amount</td>
            <td class="num">${escapeHtml(formatINR(trip.fareTotal))}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      Generated via HireD Partner Portal &bull; ${escapeHtml(trip.refCode)}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Prints the single-page Trip Completion Report using an isolated hidden iframe
 * so fixed drawers and background cards never duplicate across pages.
 */
export function printTripCompletionReport(trip: HistoryTrip): void {
  const html = buildTripCompletionReportHtml(trip);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 300);
  };

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    cleanup();
  }, 150);
}
