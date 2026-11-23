import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Updates operating location via `PUT /driver/me/location`.
class UpdateDriverLocation {
  const UpdateDriverLocation(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> call({
    required String zone,
    String? regionId,
  }) {
    final trimmedZone = zone.trim();
    if (trimmedZone.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('Please select an operating location.')),
      );
    }
    final trimmedRegionId = regionId?.trim();
    return _repository.updateLocation(
      zone: trimmedZone,
      regionId: (trimmedRegionId == null || trimmedRegionId.isEmpty)
          ? null
          : trimmedRegionId,
    );
  }
}
