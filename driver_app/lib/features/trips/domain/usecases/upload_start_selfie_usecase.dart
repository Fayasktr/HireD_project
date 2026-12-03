import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Uploads the start selfie immediately after capture; returns S3 object key.
class UploadStartSelfieUseCase {
  UploadStartSelfieUseCase(this._repository);

  final TripRepository _repository;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, String>> call({
    required Trip trip,
    required String localPath,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Start selfie upload already in progress'),
      );
    }
    if (trip.status != TripStatus.assigned) {
      return const Left(
        ValidationFailure('Start selfie is only allowed while Assigned'),
      );
    }
    final path = localPath.trim();
    if (path.isEmpty) {
      return const Left(ValidationFailure('A selfie is required to start'));
    }

    _inFlight = true;
    try {
      return await _repository.uploadStartSelfie(
        tripId: trip.id,
        localPath: path,
      );
    } finally {
      _inFlight = false;
    }
  }
}
