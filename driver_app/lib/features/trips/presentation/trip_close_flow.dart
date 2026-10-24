import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/selfie/trip_selfie_capture.dart';
import 'package:driver_app/features/trips/presentation/widgets/selfie/trip_selfie_consent_dialog.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

/// Consent → selfie → upload/verify → OTP. Returns close result or `null`.
Future<CloseTripResult?> runCloseTripSelfieAndOtpFlow({
  required BuildContext context,
  required Trip trip,
  required TripActionsController actions,
}) async {
  final selfie = await captureTripSelfie(
    context,
    purpose: TripSelfiePurpose.close,
  );
  if (selfie == null || !context.mounted) return null;

  showDialog<void>(
    context: context,
    barrierDismissible: false,
    barrierColor: AppColors.modalScrim,
    builder: (_) => const PopScope(
      canPop: false,
      child: Center(
        child: Card(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(),
                SizedBox(height: 16),
                Text(TripsStrings.closeSelfieUploading),
              ],
            ),
          ),
        ),
      ),
    ),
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
          );
          return outcome.fold(
            (failure) {
              debugPrint(
                'Error [closeTrip] OTP verify: ${failure.message}',
              );
              return false;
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
