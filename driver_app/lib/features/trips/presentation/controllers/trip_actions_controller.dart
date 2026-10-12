import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/emergency_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/domain/usecases/add_trip_expense_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/raise_concern_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/report_emergency_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/start_trip_usecase.dart';
import 'package:driver_app/features/trips/domain/usecases/verify_trip_otp_usecase.dart';
import 'package:driver_app/features/trips/presentation/mappers/trip_ui_mapper.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:fpdart/fpdart.dart';

/// Presentation orchestrator for trip mutations (SRP: screens stay UI-only).
class TripActionsController {
  TripActionsController({
    required this.startTripUseCase,
    required this.addExpenseUseCase,
    required this.raiseConcernUseCase,
    required this.reportEmergencyUseCase,
    required this.verifyTripOtpUseCase,
    this.mapper = const TripUiMapper(),
    this.currentDriverId = 'driver-1',
  });

  final StartTripUseCase startTripUseCase;
  final AddTripExpenseUseCase addExpenseUseCase;
  final RaiseConcernUseCase raiseConcernUseCase;
  final ReportEmergencyUseCase reportEmergencyUseCase;
  final VerifyTripOtpUseCase verifyTripOtpUseCase;
  final TripUiMapper mapper;
  final String currentDriverId;

  /// Latest domain snapshot per trip id (preserves status for use cases).
  final Map<String, Trip> _domainById = {};

  void syncDomainTrips(Iterable<Trip> trips) {
    for (final trip in trips) {
      _domainById[trip.id] = trip;
    }
  }

  void rememberDomainTrip(Trip trip) {
    _domainById[trip.id] = trip;
  }

  Trip _domainFor(TripUiModel ui) {
    final known = _domainById[ui.id];
    if (known != null) {
      return known.copyWith(status: mapper.toDomainStatus(ui.status));
    }
    return mapper.toDomain(ui, driverId: currentDriverId);
  }

  Future<Either<Failure, Trip>> startTrip({
    required TripUiModel trip,
    required String selfiePath,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    final result = await startTripUseCase(
      trip: _domainFor(trip),
      selfiePath: selfiePath,
      timestamp: timestamp,
      location: location,
    );
    result.fold((_) {}, rememberDomainTrip);
    return result;
  }

  Future<Either<Failure, Unit>> persistExpenses({
    required TripUiModel trip,
    required List<TripExpenseUi> expenses,
    required bool hadNoExpenses,
  }) async {
    if (hadNoExpenses) return const Right(unit);

    final domain = _domainFor(trip);
    for (final expense in expenses) {
      final type = mapper.expenseTypeFromLabel(expense.type);
      if (type == null) {
        return Left(
          ValidationFailure('Unknown expense type: ${expense.type}'),
        );
      }
      final outcome = await addExpenseUseCase(
        trip: domain,
        type: type,
        amount: expense.amount,
        description: expense.note,
      );
      final failure = outcome.fold((f) => f, (_) => null);
      if (failure != null) return Left(failure);
    }
    return const Right(unit);
  }

  Future<Either<Failure, CloseTripResult>> verifyCloseOtp({
    required TripUiModel trip,
    required String otp,
    required DateTime timestamp,
    TripLocation? location,
  }) async {
    final result = await verifyTripOtpUseCase(
      trip: _domainFor(trip),
      otp: otp,
      timestamp: timestamp,
      location: location,
    );
    result.fold((_) {}, (close) => rememberDomainTrip(close.trip));
    return result;
  }

  Future<Either<Failure, Unit>> raiseConcern({
    required TripUiModel trip,
    required ConcernReason reason,
    String? description,
  }) {
    return raiseConcernUseCase(
      trip: _domainFor(trip),
      reason: reason,
      description: description,
    );
  }

  Future<Either<Failure, Unit>> reportEmergency({
    required TripUiModel trip,
    required EmergencyCategory category,
    TripLocation? location,
  }) {
    return reportEmergencyUseCase(
      trip: _domainFor(trip),
      category: category,
      location: location,
    );
  }
}
