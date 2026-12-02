import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';

/// Close-button label shared by trip cards and trip details.
String closureCloseButtonLabel({
  ClosureProgress? closureProgress,
  bool hasClosureEvidence = false,
  bool hasCloseSelfie = false,
}) {
  if (closureProgress?.isReadyToClose ?? false) {
    return TripsStrings.completeClosure;
  }
  if ((closureProgress?.canResumeAtOtp ?? false) ||
      hasClosureEvidence ||
      hasCloseSelfie) {
    return TripsStrings.verifyOtp;
  }
  return TripsStrings.closeTrip;
}
