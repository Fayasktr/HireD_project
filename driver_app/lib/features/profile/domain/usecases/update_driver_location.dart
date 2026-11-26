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
    List<String> regionIds = const [],
  }) {
    final trimmedZone = zone.trim();
    if (trimmedZone.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('Please select an operating location.')),
      );
    }

    final normalizedIds = regionIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toList();
    final uniqueIds = [...{...normalizedIds}];
    final trimmedRegionId = regionId?.trim();
    final primary = uniqueIds.isNotEmpty
        ? uniqueIds.first
        : ((trimmedRegionId == null || trimmedRegionId.isEmpty)
            ? null
            : trimmedRegionId);
    final ids = uniqueIds.isNotEmpty
        ? uniqueIds
        : (primary == null ? const <String>[] : [primary]);

    return _repository.updateLocation(
      zone: trimmedZone,
      regionId: primary,
      regionIds: ids,
    );
  }
}
