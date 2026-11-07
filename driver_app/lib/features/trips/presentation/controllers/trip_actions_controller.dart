import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_close_selfie_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_trip_otp_usecase.dart';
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
    required this.addExpenseUseCase,
    required this.raiseConcernUseCase,
    required this.reportEmergencyUseCase,
    required this.verifyCloseSelfieUseCase,
    required this.verifyTripOtpUseCase,
  });

  final StartTripUseCase startTripUseCase;
  final AddTripExpenseUseCase addExpenseUseCase;
  final RaiseConcernUseCase raiseConcernUseCase;
  final ReportEmergencyUseCase reportEmergencyUseCase;
  final VerifyCloseSelfieUseCase verifyCloseSelfieUseCase;
  final VerifyTripOtpUseCase verifyTripOtpUseCase;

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
    if (!trip.isOngoing) return false;
    return expenseDraftFor(trip.id).isReady;
  }

  Future<Either<Failure, Trip>> startTrip({
    required Trip trip,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
  }) {
    return startTripUseCase(
      trip: trip,
      selfiePath: selfiePath,
      timestamp: timestamp,
      location: location,
    );
  }

  Future<Either<Failure, Unit>> persistExpenses({
    required Trip trip,
    required List<LoggedExpense> expenses,
    required bool hadNoExpenses,
  }) async {
    if (hadNoExpenses) {
      // Keep local lines so unchecking "no expenses" can restore them; do not
      // POST them while the driver opted out.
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

  Future<Either<Failure, CloseTripResult>> verifyCloseOtp({
    required Trip trip,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
    bool? confirmZeroExpenses,
  }) async {
    final draft = expenseDraftFor(trip.id);
    final zeroExpenses = confirmZeroExpenses ??
        (draft.hadNoExpenses || draft.expenses.isEmpty);
    final result = await verifyTripOtpUseCase(
      trip: trip,
      otp: otp,
      timestamp: timestamp,
      location: location,
      confirmZeroExpenses: zeroExpenses,
    );
    result.fold((_) {}, (_) {
      _closeSelfiesVerified.remove(trip.id);
      _expenseDrafts.remove(trip.id);
    });
    return result;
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
