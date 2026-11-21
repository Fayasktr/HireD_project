import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';

/// Ordered start steps for category-driven UX (no Flutter UI).
enum TripStartStep {
  startOdometer,
  vehiclePhotos,
  secondaryVehiclePhotos,
  handoverChecklist,
  customChecklist,
  optionalSelfie,
  confirmLocation,
}

/// Ordered close steps for category-driven UX (no Flutter UI).
enum TripCloseStep {
  endOdometer,
  otp,
  discrepancyExplanation,
  confirmZeroExpenses,
  confirmLocation,
}

/// Pure step-state helper the UI agent can drive without embedding rules in widgets.
class TripStartCloseFlow {
  TripStartCloseFlow._();

  static List<TripStartStep> startStepsFor(Trip trip) {
    final reqs = TripEvidenceRequirements.forTrip(trip);
    return [
      TripStartStep.startOdometer,
      if (reqs.requiresVehiclePhotos) TripStartStep.vehiclePhotos,
      if (reqs.requiresSecondaryVehiclePhotos)
        TripStartStep.secondaryVehiclePhotos,
      if (reqs.requiresHandoverChecklist) TripStartStep.handoverChecklist,
      if (reqs.requiresCustomChecklist) TripStartStep.customChecklist,
      TripStartStep.optionalSelfie,
      TripStartStep.confirmLocation,
    ];
  }

  static List<TripCloseStep> closeStepsFor(Trip trip) {
    return [
      TripCloseStep.endOdometer,
      if (TripOtpResolution.isRequired(trip)) TripCloseStep.otp,
      // discrepancyExplanation is post-close (server `explanationRequired`).
      TripCloseStep.confirmZeroExpenses,
      TripCloseStep.confirmLocation,
    ];
  }

  static String? otpFieldLabel(Trip trip) => TripOtpResolution.labelFor(trip);
}
