import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:fpdart/fpdart.dart';

/// Saves early onboarding profile steps (vehicle, then preferred location).
abstract class OnboardingProfileRepository {
  Future<Either<Failure, Unit>> saveVehicleDetails(VehicleDetails details);

  Future<Either<Failure, Unit>> saveOperatingLocation(OperatingLocation location);
}
