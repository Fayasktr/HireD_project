import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';
import 'package:driver_app/features/trips/domain/validators/trip_otp_validator.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';

/// Client-side close payload rules before calling the repository.
///
/// Discrepancy explanations are **not** required here — the backend decides
/// via `explanationRequired` on the close response, then Step 2
/// `discrepancy-explanation` collects the reason.
class CloseTripPayloadValidator {
  const CloseTripPayloadValidator({
    this.otpValidator = const TripOtpValidator(),
  });

  final TripOtpValidator otpValidator;

  /// [startOdometerReading] from the trip when known (client may pass cached).
  String? validate(
    Trip trip,
    CloseTripRequest request, {
    double? startOdometerReading,
  }) {
    if (!request.staged) {
      final evidenceError = validateEvidence(
        trip,
        request,
        startOdometerReading: startOdometerReading,
      );
      if (evidenceError != null) return evidenceError;
    }

    if (TripOtpResolution.isRequired(trip)) {
      final otp = request.otp ?? '';
      if (!otpValidator.canSubmit(otp)) {
        return 'OTP must be exactly 6 digits';
      }
    }

    return null;
  }

  /// Validates odometer and photo fields before `PUT .../closure-evidence`.
  String? validateEvidence(
    Trip trip,
    CloseTripRequest request, {
    double? startOdometerReading,
  }) {
    final start = startOdometerReading ?? trip.startOdometerReading;
    if (start != null && request.endOdometerReading == start) {
      return TripsStrings.endOdometerUnchangedError;
    }
    if (!_odometerReadingOk(request.endOdometerReading)) {
      return 'End odometer must be >= 0 with at most 2 decimal places';
    }
    if (request.endOdometerPhotoPath.trim().isEmpty) {
      return 'End odometer photo is required';
    }
    return null;
  }

  bool _odometerReadingOk(double value) {
    if (value < 0) return false;
    final scaled = value * 100;
    return (scaled - scaled.roundToDouble()).abs() < 1e-9;
  }
}
