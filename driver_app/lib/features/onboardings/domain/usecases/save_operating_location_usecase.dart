import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Persists preferred operating region(s) before documents.
class SaveOperatingLocationUseCase {
  const SaveOperatingLocationUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(OperatingLocation location) {
    final zone = location.zone.trim();
    final pincode = location.pincode.trim();
    final locality = location.locality?.trim();
    final regionIds = _normalizeRegionIds(location);

    if (zone.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('District is required')),
      );
    }
    if (pincode.isNotEmpty && !RegExp(r'^\d{6}$').hasMatch(pincode)) {
      return Future.value(
        const Left(ValidationFailure('Pincode must be exactly 6 digits')),
      );
    }

    final primaryRegionId = regionIds.isEmpty ? null : regionIds.first;

    return _repository.saveOperatingLocation(
      OperatingLocation(
        zone: zone,
        pincode: pincode,
        locality: (locality == null || locality.isEmpty) ? null : locality,
        regionId: primaryRegionId,
        regionIds: regionIds,
      ),
    );
  }

  List<String> _normalizeRegionIds(OperatingLocation location) {
    final fromList = location.regionIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toList();
    if (fromList.isNotEmpty) {
      return [...{...fromList}];
    }
    final single = location.regionId?.trim();
    if (single == null || single.isEmpty) return const [];
    return [single];
  }
}
