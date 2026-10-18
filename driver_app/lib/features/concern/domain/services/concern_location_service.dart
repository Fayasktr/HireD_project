import 'package:driver_app/features/concern/domain/entities/concern_location.dart';

/// Resolves the device location for emergency concerns.
///
/// Must never throw into the submit path — return `null` when unavailable.
abstract class ConcernLocationService {
  Future<ConcernLocation?> currentLocation();
}

/// Default location service until a GPS package is approved.
///
/// Returns `null` so emergency submit is never blocked by missing location.
class DeviceConcernLocationService implements ConcernLocationService {
  @override
  Future<ConcernLocation?> currentLocation() async => null;
}
