/**
 * Trip History — Export & File Serialization Utilities
 * Adheres to SRP: Separates CSV/TXT file generation and browser downloads from UI components.
 */
import type { HistoryTrip } from './tripHistoryTypes';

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
    `"COMPLETED"`,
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
  const content =
    `HireD Trip Audit & Incidentals Report\n` +
    `Ref: ${trip.refCode}\n` +
    `Category: ${trip.categoryDisplay}\n` +
    `Date: ${trip.dateLabel}\n` +
    `Driver: ${trip.driver.name} (${trip.vehicle.name} - ${trip.vehicle.plate})\n` +
    `Pickup: ${trip.origin.address}\n` +
    `Destination: ${trip.destination.address}\n` +
    `OTP Token: [${trip.otpCode}]\n`;

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${trip.refCode}_trip_details.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
