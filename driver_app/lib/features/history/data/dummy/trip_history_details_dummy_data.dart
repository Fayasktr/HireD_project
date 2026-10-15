import 'package:driver_app/features/history/domain/entities/closure_note.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/issue_detail.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';

/// PHASE1-DUMMY — single hard-coded data source for Trip History UI.
///
/// All 12 details variants for driver Ramesh Kumar (details §10).
/// Also backs the list via [asListSummaries] + [FakeTripHistoryRepository].
/// Remove or replace when Phase 3 wires the live API.
class TripHistoryDetailsDummyData {
  TripHistoryDetailsDummyData._();

  static const driverName = 'Ramesh Kumar';

  static final List<HistoryTripDetails> allDetails = [
    hd1024,
    hd1021,
    hd1010,
    hd1008,
    hd1018,
    hd1006,
    hd1005,
    hd1012,
    hd1019,
    hd1003,
    hd1002,
    hd1001,
  ];

  static HistoryTripDetails? byId(String tripId) {
    final needle = tripId
        .trim()
        .toLowerCase()
        .replaceAll('#', '')
        .replaceAll('trip ', '')
        .replaceAll(' ', '');
    for (final trip in allDetails) {
      final id = trip.id.toLowerCase();
      final code = trip.tripCode.toLowerCase();
      if (id == needle ||
          code == needle ||
          id == 'trip-$needle' ||
          needle == 'trip-$code' ||
          needle.endsWith(code) ||
          needle.contains(code)) {
        return trip;
      }
    }
    return null;
  }

  static List<HistoryTrip> asListSummaries() {
    return allDetails
        .map(
          (d) => HistoryTrip(
            id: d.id,
            tripCode: d.tripCode,
            outcome: d.outcome,
            scheduledAt: d.scheduledAt,
            endedAt: d.endedAt,
            pickup: d.pickup,
            destination: d.destination,
            companyName: d.companyName,
            distanceKm: d.distanceKm,
            payout: d.payout,
            issue: d.issue == null
                ? null
                : TripIssueSummary(
                    type: d.issue!.type,
                    status: d.issue!.status,
                    adminNote: d.issue!.adminResponse,
                  ),
          ),
        )
        .toList(growable: false);
  }

  // --- Variant 1: Completed, no issue ---
  static final hd1024 = HistoryTripDetails(
    id: 'trip-hd-1024',
    tripCode: 'HD-1024',
    outcome: TripOutcome.completed,
    scheduledAt: DateTime(2026, 10, 3, 10, 30),
    startedAt: DateTime(2026, 10, 3, 10, 34),
    endedAt: DateTime(2026, 10, 3, 11, 26),
    closedBy: ClosedBy.driver,
    pickup: 'Marine Drive, Ernakulam',
    destination: 'Infopark, Kakkanad',
    companyName: 'Sharma Travels',
    distanceKm: 14,
    expenses: const [
      TripExpense(id: 'e1', type: ExpenseType.toll, amountRupees: 120),
      TripExpense(id: 'e2', type: ExpenseType.parking, amountRupees: 80),
      TripExpense(id: 'e3', type: ExpenseType.fuel, amountRupees: 600),
    ],
    totalExpensesRupees: 800,
    fareRupees: 2850,
    driverRatePercent: 30,
    payout: TripPayout(
      amountRupees: 855,
      status: PayoutStatus.credited,
      creditedAt: DateTime(2026, 10, 3, 11, 26),
    ),
  );

  // --- Variant 2: Completed, concern declined ---
  static final hd1021 = HistoryTripDetails(
    id: 'trip-hd-1021',
    tripCode: 'HD-1021',
    outcome: TripOutcome.completed,
    scheduledAt: DateTime(2026, 10, 2, 18, 45),
    startedAt: DateTime(2026, 10, 2, 18, 50),
    endedAt: DateTime(2026, 10, 2, 19, 32),
    closedBy: ClosedBy.driver,
    pickup: 'Vytilla',
    destination: 'Infopark',
    companyName: 'Nair Logistics',
    distanceKm: 11,
    expenses: const [],
    totalExpensesRupees: 0,
    fareRupees: 2600,
    driverRatePercent: 30,
    payout: TripPayout(
      amountRupees: 780,
      status: PayoutStatus.credited,
      creditedAt: DateTime(2026, 10, 2, 19, 32),
    ),
    issue: IssueDetail(
      type: IssueType.concern,
      status: IssueStatus.declined,
      reason: 'Schedule clash',
      message:
          'I have another commitment that evening. Please assign someone else.',
      adminResponse:
          'We could not find another driver. Please complete this trip.',
      sentAt: DateTime(2026, 9, 29, 21, 15),
      reviewedAt: DateTime(2026, 9, 30, 11, 10),
    ),
  );

  // --- Variant 3: Completed, emergency declined ---
  static final hd1010 = HistoryTripDetails(
    id: 'trip-hd-1010',
    tripCode: 'HD-1010',
    outcome: TripOutcome.completed,
    scheduledAt: DateTime(2026, 9, 28, 8, 0),
    startedAt: DateTime(2026, 9, 28, 8, 5),
    endedAt: DateTime(2026, 9, 28, 9, 22),
    closedBy: ClosedBy.driver,
    pickup: 'Kakkanad',
    destination: 'Cochin International Airport',
    companyName: 'Sharma Travels',
    distanceKm: 34,
    expenses: const [
      TripExpense(id: 'e1', type: ExpenseType.toll, amountRupees: 120),
    ],
    totalExpensesRupees: 120,
    fareRupees: 3500,
    driverRatePercent: 30,
    payout: TripPayout(
      amountRupees: 1050,
      status: PayoutStatus.credited,
      creditedAt: DateTime(2026, 9, 28, 9, 22),
    ),
    issue: IssueDetail(
      type: IssueType.emergency,
      status: IssueStatus.declined,
      reason: 'Medical',
      message:
          'I have a severe headache and feel dizzy. I may not be able to drive.',
      adminResponse:
          'We could not find another driver in time. Please call HireD support.',
      sentAt: DateTime(2026, 9, 28, 6, 30),
      reviewedAt: DateTime(2026, 9, 28, 6, 50),
    ),
  );

  // --- Variant 4: Completed, OTP declined ---
  static final hd1008 = HistoryTripDetails(
    id: 'trip-hd-1008',
    tripCode: 'HD-1008',
    outcome: TripOutcome.completed,
    scheduledAt: DateTime(2026, 9, 25, 14, 0),
    startedAt: DateTime(2026, 9, 25, 14, 10),
    endedAt: DateTime(2026, 9, 25, 15, 35),
    closedBy: ClosedBy.driver,
    pickup: 'Kakkanad',
    destination: 'Cochin International Airport',
    companyName: 'Sharma Travels',
    distanceKm: 34,
    expenses: const [
      TripExpense(id: 'e1', type: ExpenseType.toll, amountRupees: 120),
    ],
    totalExpensesRupees: 120,
    fareRupees: 2400,
    driverRatePercent: 30,
    payout: TripPayout(
      amountRupees: 720,
      status: PayoutStatus.credited,
      creditedAt: DateTime(2026, 9, 25, 15, 35),
    ),
    issue: IssueDetail(
      type: IssueType.otpProblem,
      status: IssueStatus.declined,
      reason: 'The customer will not share the OTP',
      message: 'The customer is upset and will not give me the OTP.',
      adminResponse: 'Please get the OTP from the customer.',
      sentAt: DateTime(2026, 9, 25, 15, 20),
      reviewedAt: DateTime(2026, 9, 25, 15, 28),
    ),
  );

  // --- Variant 5: Closed by HireD, OTP closed by admin ---
  static final hd1018 = HistoryTripDetails(
    id: 'trip-hd-1018',
    tripCode: 'HD-1018',
    outcome: TripOutcome.closedByAdmin,
    scheduledAt: DateTime(2026, 10, 1, 9, 0),
    startedAt: DateTime(2026, 10, 1, 9, 10),
    endedAt: DateTime(2026, 10, 1, 10, 22),
    closedBy: ClosedBy.admin,
    pickup: 'Edappally',
    destination: 'Fort Kochi',
    companyName: 'Sharma Travels',
    distanceKm: 18,
    expenses: const [
      TripExpense(id: 'e1', type: ExpenseType.toll, amountRupees: 120),
      TripExpense(id: 'e2', type: ExpenseType.parking, amountRupees: 80),
    ],
    totalExpensesRupees: 200,
    fareRupees: 3400,
    driverRatePercent: 30,
    payout: TripPayout(
      amountRupees: 1020,
      status: PayoutStatus.credited,
      creditedAt: DateTime(2026, 10, 1, 10, 22),
    ),
    issue: IssueDetail(
      type: IssueType.otpProblem,
      status: IssueStatus.closedByAdmin,
      reason: 'The customer will not share the OTP',
      message: 'The customer is upset and refuses to give the OTP.',
      adminResponse: 'Checked with the customer. Closed by admin.',
      sentAt: DateTime(2026, 10, 1, 10, 15),
      reviewedAt: DateTime(2026, 10, 1, 10, 22),
    ),
  );

  // --- Variant 6: Closed by HireD, emergency accepted mid-trip ---
  static final hd1006 = HistoryTripDetails(
    id: 'trip-hd-1006',
    tripCode: 'HD-1006',
    outcome: TripOutcome.closedByAdmin,
    scheduledAt: DateTime(2026, 9, 23, 15, 0),
    startedAt: DateTime(2026, 9, 23, 15, 5),
    endedAt: DateTime(2026, 9, 23, 15, 50),
    closedBy: ClosedBy.admin,
    pickup: 'Aluva',
    destination: 'Cochin International Airport',
    companyName: 'Nair Logistics',
    distanceKm: 22,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(
      amountRupees: 0,
      status: PayoutStatus.decidedByAdmin,
    ),
    issue: IssueDetail(
      type: IssueType.emergency,
      status: IssueStatus.accepted,
      reason: 'Accident',
      message: 'A vehicle hit mine and I cannot continue.',
      adminResponse: 'Understood. We have closed the trip. Stay safe.',
      sentAt: DateTime(2026, 9, 23, 15, 30),
      reviewedAt: DateTime(2026, 9, 23, 15, 42),
    ),
  );

  // --- Variant 7: Closed by HireD, stuck trip, no issue ---
  static final hd1005 = HistoryTripDetails(
    id: 'trip-hd-1005',
    tripCode: 'HD-1005',
    outcome: TripOutcome.closedByAdmin,
    scheduledAt: DateTime(2026, 9, 22, 9, 0),
    startedAt: DateTime(2026, 9, 22, 9, 5),
    endedAt: DateTime(2026, 9, 22, 19, 30),
    closedBy: ClosedBy.admin,
    pickup: 'Kaloor',
    destination: 'Aluva',
    companyName: 'Nair Logistics',
    distanceKm: 16,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(
      amountRupees: 0,
      status: PayoutStatus.decidedByAdmin,
    ),
    closureNote: ClosureNote(
      text:
          'This trip was not closed by the driver. Closed by HireD after checking with the driver.',
      at: DateTime(2026, 9, 22, 19, 30),
    ),
  );

  // --- Variant 8: Released, concern accepted ---
  static final hd1012 = HistoryTripDetails(
    id: 'trip-hd-1012',
    tripCode: 'HD-1012',
    outcome: TripOutcome.released,
    scheduledAt: DateTime(2026, 9, 27, 9, 0),
    startedAt: null,
    endedAt: DateTime(2026, 9, 24, 20, 30),
    closedBy: ClosedBy.none,
    pickup: 'Thevara',
    destination: 'Kalamassery',
    companyName: 'Nair Logistics',
    distanceKm: 12,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(amountRupees: 0, status: PayoutStatus.none),
    issue: IssueDetail(
      type: IssueType.concern,
      status: IssueStatus.accepted,
      reason: 'Vehicle issue',
      message: 'My vehicle is in the workshop and will not be ready.',
      adminResponse: 'Approved. Reassigned.',
      sentAt: DateTime(2026, 9, 24, 18, 10),
      reviewedAt: DateTime(2026, 9, 24, 20, 30),
    ),
  );

  // --- Variant 9: Released, emergency accepted before start ---
  static final hd1019 = HistoryTripDetails(
    id: 'trip-hd-1019',
    tripCode: 'HD-1019',
    outcome: TripOutcome.released,
    scheduledAt: DateTime(2026, 9, 30, 8, 0),
    startedAt: null,
    endedAt: DateTime(2026, 9, 30, 7, 5),
    closedBy: ClosedBy.none,
    pickup: 'Aluva',
    destination: 'Kakkanad',
    companyName: 'Nair Logistics',
    distanceKm: 21,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(amountRupees: 0, status: PayoutStatus.none),
    issue: IssueDetail(
      type: IssueType.emergency,
      status: IssueStatus.accepted,
      reason: 'Medical',
      message: 'I am unwell and cannot drive this morning.',
      adminResponse: 'Approved. Trip given to another driver.',
      sentAt: DateTime(2026, 9, 30, 6, 45),
      reviewedAt: DateTime(2026, 9, 30, 7, 5),
    ),
  );

  // --- Variant 10: Released, admin reassigned, no issue ---
  static final hd1003 = HistoryTripDetails(
    id: 'trip-hd-1003',
    tripCode: 'HD-1003',
    outcome: TripOutcome.released,
    scheduledAt: DateTime(2026, 9, 19, 11, 0),
    startedAt: null,
    endedAt: DateTime(2026, 9, 19, 10, 0),
    closedBy: ClosedBy.none,
    pickup: 'Palarivattom',
    destination: 'Marine Drive',
    companyName: 'Sharma Travels',
    distanceKm: 8,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(amountRupees: 0, status: PayoutStatus.none),
    closureNote: ClosureNote(
      text: 'HireD reassigned this trip to another driver.',
      at: DateTime(2026, 9, 19, 10, 0),
    ),
  );

  // --- Variant 11: Missed ---
  static final hd1002 = HistoryTripDetails(
    id: 'trip-hd-1002',
    tripCode: 'HD-1002',
    outcome: TripOutcome.missed,
    scheduledAt: DateTime(2026, 9, 18, 7, 0),
    startedAt: null,
    endedAt: DateTime(2026, 9, 18, 8, 0),
    closedBy: ClosedBy.none,
    pickup: 'Kakkanad',
    destination: 'Cochin International Airport',
    companyName: 'Sharma Travels',
    distanceKm: 34,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(amountRupees: 0, status: PayoutStatus.none),
    closureNote: ClosureNote(
      text: 'This trip was not started, so HireD marked it as missed.',
      at: DateTime(2026, 9, 18, 8, 0),
    ),
  );

  // --- Variant 12: Cancelled ---
  static final hd1001 = HistoryTripDetails(
    id: 'trip-hd-1001',
    tripCode: 'HD-1001',
    outcome: TripOutcome.cancelled,
    scheduledAt: DateTime(2026, 9, 17, 17, 0),
    startedAt: null,
    endedAt: DateTime(2026, 9, 17, 16, 0),
    closedBy: ClosedBy.none,
    pickup: 'Vytilla',
    destination: 'Infopark',
    companyName: 'Nair Logistics',
    distanceKm: 11,
    expenses: const [],
    totalExpensesRupees: 0,
    payout: const TripPayout(amountRupees: 0, status: PayoutStatus.none),
    closureNote: ClosureNote(
      text: 'This trip was cancelled.',
      at: DateTime(2026, 9, 17, 16, 0),
    ),
  );
}
