import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_discrepancy_explanation_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/upload_start_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:fpdart/fpdart.dart';

/// Local expense draft kept while the trip is Ongoing (not yet on the server list).
class TripExpenseDraft {
  const TripExpenseDraft({
    this.expenses = const [],
    this.hadNoExpenses = false,
  });

  final List<LoggedExpense> expenses;
  final bool hadNoExpenses;

  double get totalAmount =>
      hadNoExpenses ? 0 : expenses.fold<double>(0, (s, e) => s + e.amount);

  bool get isReady => hadNoExpenses || expenses.isNotEmpty;
}

/// Presentation orchestrator for trip mutations (screens stay UI-only).
class TripActionsController {
  TripActionsController({
    required this.startTripUseCase,
    required this.uploadStartSelfieUseCase,
    required this.addExpenseUseCase,
    required this.raiseConcernUseCase,
    required this.reportEmergencyUseCase,
    required this.verifyCloseSelfieUseCase,
    required this.closeTripUseCase,
    required this.submitDiscrepancyExplanationUseCase,
  });

  final StartTripUseCase startTripUseCase;
  final UploadStartSelfieUseCase uploadStartSelfieUseCase;
  final AddTripExpenseUseCase addExpenseUseCase;
  final RaiseConcernUseCase raiseConcernUseCase;
  final ReportEmergencyUseCase reportEmergencyUseCase;
  final VerifyCloseSelfieUseCase verifyCloseSelfieUseCase;
  final CloseTripUseCase closeTripUseCase;
  final SubmitDiscrepancyExplanationUseCase submitDiscrepancyExplanationUseCase;

  final Map<String, TripExpenseDraft> _expenseDrafts = {};
  final Set<String> _closeSelfiesVerified = {};

  TripExpenseDraft expenseDraftFor(String tripId) {
    return _expenseDrafts[tripId] ?? const TripExpenseDraft();
  }

  void setExpenseDraft(String tripId, TripExpenseDraft draft) {
    _expenseDrafts[tripId] = draft;
  }

  bool hasCloseSelfie(Trip trip) =>
      trip.hasCloseSelfie || _closeSelfiesVerified.contains(trip.id);

  void markCloseSelfieVerified(String tripId) {
    _closeSelfiesVerified.add(tripId);
  }

  bool canCloseTrip(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      final leg = trip.activeLeg;
      if (leg == null || !leg.isOngoing) return false;
      return expenseDraftFor(leg.id).isReady || leg.hasExpenses;
    }
    if (!trip.isOngoing) return false;
    return expenseDraftFor(trip.id).isReady;
  }

  /// Trip id used for expense drafts / start / close (active leg when VC).
  String actionTripId(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      return trip.activeLeg?.id ?? trip.id;
    }
    return trip.id;
  }

  Trip actionTrip(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      final leg = trip.activeLeg;
      if (leg != null) return trip.asLegTrip(leg);
    }
    return trip;
  }

  Future<Either<Failure, Trip>> startTrip({
    required Trip trip,
    required StartTripRequest request,
  }) {
    return startTripUseCase(trip: trip, request: request);
  }

  Future<Either<Failure, String>> uploadStartSelfie({
    required Trip trip,
    required String localPath,
  }) {
    return uploadStartSelfieUseCase(trip: trip, localPath: localPath);
  }

  Future<Either<Failure, Unit>> persistExpenses({
    required Trip trip,
    required List<LoggedExpense> expenses,
    required bool hadNoExpenses,
  }) async {
    if (hadNoExpenses) {
      setExpenseDraft(
        trip.id,
        TripExpenseDraft(expenses: expenses, hadNoExpenses: true),
      );
      return const Right(unit);
    }

    for (final expense in expenses) {
      final type = _expenseTypeFromLabel(expense.type);
      if (type == null) {
        return Left(ValidationFailure('Unknown expense type: ${expense.type}'));
      }
      final outcome = await addExpenseUseCase(
        trip: trip,
        type: type,
        amount: expense.amount,
        description: expense.note,
        receiptPath: expense.receiptPath,
      );
      final failure = outcome.fold((f) => f, (_) => null);
      if (failure != null) return Left(failure);
    }

    setExpenseDraft(
      trip.id,
      TripExpenseDraft(expenses: expenses, hadNoExpenses: false),
    );
    return const Right(unit);
  }

  Future<Either<Failure, Unit>> verifyCloseSelfie({
    required Trip trip,
    required String selfiePath,
  }) async {
    final result = await verifyCloseSelfieUseCase(
      trip: trip,
      selfiePath: selfiePath,
    );
    result.fold((_) {}, (_) => markCloseSelfieVerified(trip.id));
    return result;
  }

  Future<Either<Failure, CloseTripResult>> closeTrip({
    required Trip trip,
    required CloseTripRequest request,
  }) async {
    final draft = expenseDraftFor(trip.id);
    final zeroExpenses = request.confirmZeroExpenses ||
        draft.hadNoExpenses ||
        draft.expenses.isEmpty;
    final result = await closeTripUseCase(
      trip: trip,
      request: CloseTripRequest(
        endOdometerReading: request.endOdometerReading,
        endOdometerPhotoPath: request.endOdometerPhotoPath,
        vehiclePhotos: request.vehiclePhotos,
        otp: request.otp,
        gpsDistanceKm: request.gpsDistanceKm,
        gpsSignalPoor: request.gpsSignalPoor,
        driverExplanation: request.driverExplanation,
        confirmZeroExpenses: zeroExpenses,
        location: request.location,
      ),
    );
    result.fold((_) {}, (_) {
      _closeSelfiesVerified.remove(trip.id);
      _expenseDrafts.remove(trip.id);
    });
    return result;
  }

  Future<Either<Failure, DiscrepancyExplanationResult>>
      submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) {
    return submitDiscrepancyExplanationUseCase(
      tripId: tripId,
      driverExplanation: driverExplanation,
    );
  }

  /// Legacy OTP-centric close used by older call sites.
  Future<Either<Failure, CloseTripResult>> verifyCloseOtp({
    required Trip trip,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool? confirmZeroExpenses,
    double? endOdometerReading,
    String? endOdometerPhotoPath,
    double? gpsDistanceKm,
    bool gpsSignalPoor = false,
    String? driverExplanation,
  }) {
    return closeTrip(
      trip: trip,
      request: CloseTripRequest(
        endOdometerReading:
            endOdometerReading ?? trip.startOdometerReading ?? 0,
        endOdometerPhotoPath: endOdometerPhotoPath ?? 'legacy',
        otp: otp,
        gpsDistanceKm: gpsDistanceKm,
        gpsSignalPoor: gpsSignalPoor,
        driverExplanation: driverExplanation,
        confirmZeroExpenses: confirmZeroExpenses ?? false,
        location: location,
      ),
    );
  }

  Future<Either<Failure, Unit>> raiseConcern({
    required Trip trip,
    required ConcernReason reason,
    String? description,
  }) {
    return raiseConcernUseCase(
      trip: trip,
      reason: reason,
      description: description,
    );
  }

  Future<Either<Failure, Unit>> reportEmergency({
    required Trip trip,
    required EmergencyCategory category,
    TripLocation? location,
  }) {
    return reportEmergencyUseCase(
      trip: trip,
      category: category,
      location: location,
    );
  }

  ExpenseType? _expenseTypeFromLabel(String label) {
    switch (label) {
      case ExpensesStrings.fuel:
        return ExpenseType.fuel;
      case ExpensesStrings.toll:
        return ExpenseType.toll;
      case ExpensesStrings.parking:
        return ExpenseType.parking;
      case ExpensesStrings.other:
        return ExpenseType.food;
      default:
        return null;
    }
  }
}
