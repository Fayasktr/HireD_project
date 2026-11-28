import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';

/// Ordered start steps for category-driven UX (no Flutter UI).
enum TripStartStep {
  startSelfie,
  vehiclePhotos,
  secondaryVehiclePhotos,
  handoverChecklist,
  customChecklist,
  startOdometer,
  confirmLocation,
}

/// Ordered close steps for category-driven UX (no Flutter UI).
enum TripCloseStep {
  closeSelfie,
  vehiclePhotos,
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
      if (reqs.requiresStartSelfie) TripStartStep.startSelfie,
      if (reqs.requiresVehiclePhotos) TripStartStep.vehiclePhotos,
      if (reqs.requiresSecondaryVehiclePhotos)
        TripStartStep.secondaryVehiclePhotos,
      if (reqs.requiresHandoverChecklist) TripStartStep.handoverChecklist,
      if (reqs.requiresCustomChecklist) TripStartStep.customChecklist,
      TripStartStep.startOdometer,
      TripStartStep.confirmLocation,
    ];
  }

  static List<TripCloseStep> closeStepsFor(Trip trip) {
    final reqs = TripEvidenceRequirements.forTrip(trip);
    return [
      if (reqs.requiresCloseSelfie) TripCloseStep.closeSelfie,
      if (reqs.requiresCloseVehiclePhotos) TripCloseStep.vehiclePhotos,
      TripCloseStep.endOdometer,
      if (TripOtpResolution.isRequired(trip)) TripCloseStep.otp,
      // discrepancyExplanation is post-close (server `explanationRequired`).
      TripCloseStep.confirmZeroExpenses,
      TripCloseStep.confirmLocation,
    ];
  }

  static String? otpFieldLabel(Trip trip) => TripOtpResolution.labelFor(trip);
}
