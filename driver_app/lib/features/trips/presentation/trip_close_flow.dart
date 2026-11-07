import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/selfie/trip_selfie_consent_dialog.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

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
  );
}

/// Consent → selfie → upload/verify → OTP. Returns close result or `null`.
Future<CloseTripResult?> runCloseTripSelfieAndOtpFlow({
  required BuildContext context,
  required Trip trip,
  required TripActionsController actions,
}) async {
  if (!actions.hasCloseSelfie(trip)) {
    final selfie = await captureTripSelfie(
      context,
      purpose: TripSelfiePurpose.close,
    );
    if (selfie == null || !context.mounted) return null;

    showTripProcessingDialog(
      context,
      title: TripsStrings.closeSelfieUploading,
      subtitle: TripsStrings.closeProcessingSubtitle,
    );

    final upload = await actions.verifyCloseSelfie(
      trip: trip,
      selfiePath: selfie.path,
    );
    if (context.mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }

    final uploadFailed = upload.fold((f) => f.message, (_) => null);
    if (uploadFailed != null) {
      debugPrint('Error [closeTrip] close selfie upload/verify: $uploadFailed');
      if (context.mounted) {
        AppSnackBar.error(context, uploadFailed);
      }
      return null;
    }
  }
  if (!context.mounted) return null;

  CloseTripResult? closeResult;
  final verified = await Navigator.of(context).push<bool>(
    MaterialPageRoute(
      builder: (_) => OtpVerificationScreen(
        mode: OtpVerificationMode.tripClose,
        supportPhone: trip.contactPhone,
        onVerify: (otp) async {
          final outcome = await actions.verifyCloseOtp(
            trip: trip,
            otp: otp,
            timestamp: DateTime.now().toUtc(),
            location: trip.destination,
          );
          return outcome.fold(
            (failure) {
              debugPrint(
                'Error [closeTrip] OTP verify: ${failure.message}',
              );
              return failure.message.isNotEmpty
                  ? failure.message
                  : 'Incorrect OTP. Please try again.';
            },
            (close) {
              closeResult = close;
              return true;
            },
          );
        },
      ),
    ),
  );

  if (verified != true || closeResult == null) {
    debugPrint('Error [closeTrip] OTP step cancelled or failed');
    return null;
  }
  return closeResult;
}
