import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_close_evidence_screen.dart';
import 'package:material_ui/material_ui.dart';

/// The closed [Trip] to show after a successful close.
///
/// Prefers the server's trip when it already reports `closed`; otherwise
/// patches the local one so the UI reflects the close immediately.
Trip resolveClosedTrip(
  Trip trip,
  CloseTripResult close, {
  DateTime? now,
}) {
  if (close.trip.status == TripStatus.closed) return close.trip;
  return trip.copyWith(
    status: TripStatus.closed,
    walletCreditAmount: close.walletCreditAmount,
    completedAt: (now ?? DateTime.now()).toUtc(),
    payoutHoldStatus: close.payoutHoldStatus,
  );
}

/// Phase 2 close: end odometer → OTP (if required) → close.
/// When close returns `explanationRequired`, Step 2 modal collects the reason.
Future<CloseTripResult?> runCloseTripSelfieAndOtpFlow({
  required BuildContext context,
  required Trip trip,
  required TripActionsController actions,
}) {
  return runCloseTripEvidenceFlow(
    context: context,
    trip: trip,
    actions: actions,
  );
}

Future<CloseTripResult?> runCloseTripEvidenceFlow({
  required BuildContext context,
  required Trip trip,
  required TripActionsController actions,
}) {
  return Navigator.of(context).push<CloseTripResult>(
    MaterialPageRoute(
      builder: (_) => TripCloseEvidenceScreen(
        trip: trip,
        actionsController: actions,
      ),
    ),
  );
}
