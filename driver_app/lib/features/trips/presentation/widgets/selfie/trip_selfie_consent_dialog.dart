import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Whether the selfie is required to start or to finish a trip.
enum TripSelfiePurpose { start, close }

/// Short consent before opening the camera for a trip selfie.
///
/// Returns `true` when the driver taps proceed, `false` on cancel, or `null`
/// if the barrier is dismissed.
class TripSelfieConsentDialog extends StatelessWidget {
  const TripSelfieConsentDialog({
    super.key,
    required this.purpose,
    this.onProceed,
  });

  final TripSelfiePurpose purpose;

  /// Optional hook after the driver confirms (before the dialog pops `true`).
  final VoidCallback? onProceed;

  static Future<bool?> show(
    BuildContext context, {
    required TripSelfiePurpose purpose,
    VoidCallback? onProceed,
  }) {
    return showDialog<bool>(
      context: context,
      barrierColor: AppColors.modalScrim,
      builder: (_) => TripSelfieConsentDialog(
        purpose: purpose,
        onProceed: onProceed,
      ),
    );
  }

  bool get _isStart => purpose == TripSelfiePurpose.start;

  String get _title => _isStart
      ? TripsStrings.selfieConsentStartTitle
      : TripsStrings.selfieConsentCloseTitle;

  String get _body => _isStart
      ? TripsStrings.selfieConsentStartBody
      : TripsStrings.selfieConsentCloseBody;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: AppColors.surfaceCard,
      insetPadding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
        vertical: AppDimensions.space24,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: AppColors.brandLight,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                  child: const Icon(
                    Icons.photo_camera_outlined,
                    color: AppColors.primary,
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Text(
                    _title,
                    style: AppTextStyles.titleMedium(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppDimensions.space12),
            Text(
              _body,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppDimensions.space16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(false),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                      foregroundColor: AppColors.textPrimary,
                      side: const BorderSide(color: AppColors.borderStrong),
                    ),
                    child: const Text(TripsStrings.selfieConsentCancel),
                  ),
                ),
                const SizedBox(width: AppDimensions.space8),
                Expanded(
                  child: FilledButton(
                    onPressed: () {
                      onProceed?.call();
                      Navigator.of(context).pop(true);
                    },
                    style: FilledButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: const Text(TripsStrings.selfieConsentProceed),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
