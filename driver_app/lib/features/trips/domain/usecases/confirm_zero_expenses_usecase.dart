import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Persists explicit no-expenses confirmation on the server (`PUT .../expenses/zero`).
class ConfirmZeroExpensesUseCase {
  ConfirmZeroExpensesUseCase(this._repository);

  final TripRepository _repository;

  Future<Either<Failure, Unit>> call({required Trip trip}) {
    if (trip.status != TripStatus.ongoing) {
      return Future.value(
        const Left(
          ValidationFailure('Expenses can only be confirmed while Ongoing'),
        ),
      );
    }
    return _repository.confirmZeroExpenses(tripId: trip.id);
  }
}
