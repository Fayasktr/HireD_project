import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_evidence_requirements.dart';
import 'package:driver_app/features/trips/domain/services/trip_otp_resolution.dart';

/// Ordered UX steps for Phase 2 start → execution → close.
enum TripEvidenceFlowStep {
  startSelfie,
  preTripPhotos,
  startOdometer,
  execution,
  closeSelfie,
  closeVehiclePhotos,
  endOdometer,
  discrepancyExplanation,
  otp,
  completed,
}

/// Builds the visible stepper steps from trip classification.
class TripEvidenceFlowPlan {
  const TripEvidenceFlowPlan(this.steps);

  final List<TripEvidenceFlowStep> steps;

  factory TripEvidenceFlowPlan.forTrip(Trip trip) {
    final reqs = TripEvidenceRequirements.forTrip(trip);
    final steps = <TripEvidenceFlowStep>[
      if (reqs.requiresStartSelfie) TripEvidenceFlowStep.startSelfie,
      if (reqs.requiresVehiclePhotos ||
          reqs.requiresSecondaryVehiclePhotos ||
          reqs.requiresCustomChecklist ||
          reqs.requiresHandoverChecklist)
        TripEvidenceFlowStep.preTripPhotos,
      TripEvidenceFlowStep.startOdometer,
      TripEvidenceFlowStep.execution,
      if (reqs.requiresCloseSelfie) TripEvidenceFlowStep.closeSelfie,
      if (reqs.requiresCloseVehiclePhotos)
        TripEvidenceFlowStep.closeVehiclePhotos,
      TripEvidenceFlowStep.endOdometer,
      // Discrepancy explanation is a post-close Step 2 modal when the close
      // API returns `explanationRequired: true` — not a pre-close wizard step.
      if (TripOtpResolution.isRequired(trip)) TripEvidenceFlowStep.otp,
      TripEvidenceFlowStep.completed,
    ];
    return TripEvidenceFlowPlan(List.unmodifiable(steps));
  }

  bool contains(TripEvidenceFlowStep step) => steps.contains(step);

  TripEvidenceFlowStep? nextAfter(TripEvidenceFlowStep current) {
    final index = steps.indexOf(current);
    if (index < 0 || index >= steps.length - 1) return null;
    return steps[index + 1];
  }
}
