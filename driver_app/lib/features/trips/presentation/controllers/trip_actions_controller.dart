import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/close_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/confirm_zero_expenses_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/request_closure_otp_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/save_trip_checklist_item_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/submit_closure_evidence_usecase.dart';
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
    required this.verifyCloseSelfieUseCase,
    required this.closeTripUseCase,
    required this.submitDiscrepancyExplanationUseCase,
    this.confirmZeroExpensesUseCase,
    this.submitClosureEvidenceUseCase,
    this.requestClosureOtpUseCase,
    this.saveTripChecklistItemUseCase,
  });

  final StartTripUseCase startTripUseCase;
  final UploadStartSelfieUseCase uploadStartSelfieUseCase;
  final AddTripExpenseUseCase addExpenseUseCase;
  final ConfirmZeroExpensesUseCase? confirmZeroExpensesUseCase;
  final VerifyCloseSelfieUseCase verifyCloseSelfieUseCase;
  final SubmitClosureEvidenceUseCase? submitClosureEvidenceUseCase;
  final RequestClosureOtpUseCase? requestClosureOtpUseCase;
  final SaveTripChecklistItemUseCase? saveTripChecklistItemUseCase;
  final CloseTripUseCase closeTripUseCase;
  final SubmitDiscrepancyExplanationUseCase submitDiscrepancyExplanationUseCase;

  final Map<String, TripExpenseDraft> _expenseDrafts = {};
  final Set<String> _closeSelfiesVerified = {};
  final Set<String> _closureEvidenceSubmitted = {};
  final Map<String, TripEvidenceDraft> _evidenceDrafts = {};

  // Drafts are kept per phase: start photos must never leak into close.
  static String _draftKey(String tripId, String phase) => '$phase:$tripId';

  TripEvidenceDraft? evidenceDraftFor(
    String tripId, {
    String phase = 'start',
  }) => _evidenceDrafts[_draftKey(tripId, phase)];

  void saveEvidenceDraft(
    String tripId,
    TripEvidenceFlowController flow, {
    String phase = 'start',
  }) {
    _evidenceDrafts[_draftKey(tripId, phase)] = TripEvidenceDraft.fromFlow(
      flow,
    );
  }

  void clearEvidenceDraft(String tripId) {
    _evidenceDrafts.remove(_draftKey(tripId, 'start'));
    _evidenceDrafts.remove(_draftKey(tripId, 'close'));
  }

  TripExpenseDraft expenseDraftFor(String tripId) {
    return _expenseDrafts[tripId] ?? const TripExpenseDraft();
  }

  void setExpenseDraft(String tripId, TripExpenseDraft draft) {
    _expenseDrafts[tripId] = draft;
  }

  /// Draft/flag scope: VC legs share one server trip id, so scope per leg.
  String draftScopeFor(Trip trip) =>
      trip.parentTripId != null && trip.legIndex != null
      ? '${trip.parentTripId}:leg${trip.legIndex}'
      : trip.id;

  static String _legScope(String parentId, int legIndex) =>
      '$parentId:leg$legIndex';

  bool hasCloseSelfie(Trip trip) =>
      trip.hasCloseSelfie ||
      _closeSelfiesVerified.contains(draftScopeFor(trip)) ||
      hasClosureEvidence(trip);

  void markCloseSelfieVerified(String tripId) {
    _closeSelfiesVerified.add(tripId);
  }

  bool hasClosureEvidence(Trip trip) =>
      (trip.closureProgress?.closureEvidenceSubmitted ?? false) ||
      _closureEvidenceSubmitted.contains(draftScopeFor(trip));

  void markClosureEvidenceSubmitted(String tripId) {
    _closureEvidenceSubmitted.add(tripId);
  }

  bool expensesReadyFor(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      final leg = trip.activeLeg;
      if (leg == null) return false;
      return expenseDraftFor(_legScope(trip.id, leg.legIndex)).isReady ||
          leg.hasExpenses ||
          (trip.closureProgress?.expensesUnlocked ?? false);
    }
    return expenseDraftFor(trip.id).isReady ||
        (trip.closureProgress?.expensesUnlocked ?? false);
  }

  bool canCloseTrip(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      final leg = trip.activeLeg;
      if (leg == null || !leg.isOngoing) return false;
      return expenseDraftFor(_legScope(trip.id, leg.legIndex)).isReady ||
          leg.hasExpenses ||
          (trip.closureProgress?.expensesUnlocked ?? false);
    }
    if (!trip.isOngoing) return false;
    return expensesReadyFor(trip);
  }

  /// Draft scope used for expense drafts (active leg scope when VC).
  String actionTripId(Trip trip) {
    if (trip.isVehicleChangeExchange) {
      final leg = trip.activeLeg;
      if (leg != null) return _legScope(trip.id, leg.legIndex);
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
  }) async {
    final result = await startTripUseCase(trip: trip, request: request);
    result.fold((_) {}, (_) => clearEvidenceDraft(draftScopeFor(trip)));
    return result;
  }

  Future<Either<Failure, List<CustomChecklistItemCompletion>>>
  saveChecklistItem({
    required Trip trip,
    required CustomChecklistConfigItem item,
    required SaveTripChecklistItemRequest request,
  }) async {
    final useCase = saveTripChecklistItemUseCase;
    if (useCase == null) {
      return const Left(ValidationFailure('Checklist use case not configured'));
    }
    return useCase(trip: trip, item: item, request: request);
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
      if (confirmZeroExpensesUseCase != null) {
        final confirmed = await confirmZeroExpensesUseCase!(trip: trip);
        final failure = confirmed.fold((f) => f, (_) => null);
        if (failure != null) return Left(failure);
      }
      setExpenseDraft(
        draftScopeFor(trip),
        TripExpenseDraft(expenses: expenses, hadNoExpenses: true),
      );
      return const Right(unit);
    }

    for (final expense in expenses) {
      // Rows seeded from the server payload keep their server id — they are
      // already saved, so do not POST them again. Local rows use `local-` ids.
      if (!expense.id.startsWith('local-')) continue;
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
      draftScopeFor(trip),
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
    result.fold((_) {}, (_) => markCloseSelfieVerified(draftScopeFor(trip)));
    return result;
  }

  Future<Either<Failure, Unit>> submitClosureEvidence({
    required Trip trip,
    required CloseTripRequest request,
  }) async {
    final useCase = submitClosureEvidenceUseCase;
    if (useCase == null) {
      return const Left(
        ValidationFailure('Closure evidence use case not configured'),
      );
    }
    final result = await useCase(trip: trip, request: request);
    result.fold(
      (_) {},
      (_) => markClosureEvidenceSubmitted(draftScopeFor(trip)),
    );
    return result;
  }

  Future<Either<Failure, ClosureOtpDispatchResult>> requestClosureOtp({
    required Trip trip,
  }) async {
    final useCase = requestClosureOtpUseCase;
    if (useCase == null) {
      return const Left(
        ValidationFailure('Closure OTP use case not configured'),
      );
    }
    return useCase(trip: trip);
  }

  Future<Either<Failure, CloseTripResult>> closeTrip({
    required Trip trip,
    required CloseTripRequest request,
  }) async {
    // VC leg trips share the server trip id; tell the API which leg closes.
    final legIndex = trip.parentTripId != null ? trip.legIndex : null;
    final CloseTripRequest outgoing;
    if (request.staged) {
      outgoing = CloseTripRequest.stagedClose(otp: request.otp, legIndex: legIndex);
    } else {
      final draft = expenseDraftFor(draftScopeFor(trip));
      final zeroExpenses =
          request.confirmZeroExpenses ||
          draft.hadNoExpenses ||
          draft.expenses.isEmpty ||
          (trip.closureProgress?.zeroExpensesConfirmed ?? false);
      outgoing = CloseTripRequest(
        endOdometerReading: request.endOdometerReading,
        endOdometerPhotoPath: request.endOdometerPhotoPath,
        vehiclePhotos: request.vehiclePhotos,
        otp: request.otp,
        gpsDistanceKm: request.gpsDistanceKm,
        gpsSignalPoor: request.gpsSignalPoor,
        driverExplanation: request.driverExplanation,
        confirmZeroExpenses: zeroExpenses,
        location: request.location,
        legIndex: legIndex,
      );
    }
    final result = await closeTripUseCase(trip: trip, request: outgoing);
    result.fold((_) {}, (_) {
      final scope = draftScopeFor(trip);
      _closeSelfiesVerified.remove(scope);
      _closureEvidenceSubmitted.remove(scope);
      _expenseDrafts.remove(scope);
      clearEvidenceDraft(scope);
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
