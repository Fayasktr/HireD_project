import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Requests or retries the signed OTP email (`POST .../closure-otp`).
class RequestClosureOtpUseCase {
  RequestClosureOtpUseCase(this._repository);

  final TripRepository _repository;

  Future<Either<Failure, ClosureOtpDispatchResult>> call({required Trip trip}) {
    if (trip.status != TripStatus.ongoing) {
      return Future.value(
        const Left(
          ValidationFailure('OTP can only be requested while Ongoing'),
        ),
      );
    }
    return _repository.requestClosureOtp(tripId: trip.id);
  }
}
