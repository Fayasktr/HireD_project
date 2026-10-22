import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Uploads and verifies the close-trip selfie before OTP can close the trip.
class VerifyCloseSelfieUseCase {
  VerifyCloseSelfieUseCase(this._repository);

  final TripRepository _repository;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Unit>> call({
    required Trip trip,
    required String? selfiePath,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Close selfie upload already in progress'),
      );
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Close selfie is only allowed while Ongoing'),
      );
    }
    final path = selfiePath?.trim() ?? '';
    if (path.isEmpty) {
      return const Left(ValidationFailure('A selfie is required to finish'));
    }

    _inFlight = true;
    try {
      return await _repository.verifyCloseSelfie(
        tripId: trip.id,
        selfiePath: path,
      );
    } finally {
      _inFlight = false;
    }
  }
}
