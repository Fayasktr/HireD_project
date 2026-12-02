import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/selfie/selfie_checklist.dart';
import 'package:material_ui/material_ui.dart';

/// Preview of the captured selfie before starting the trip.
class SelfiePreviewScreen extends StatelessWidget {
  const SelfiePreviewScreen({super.key, required this.imageFile});

  final File imageFile;

  static String _selfieStamp() {
    const formatter = TripTimeFormatter();
    final now = DateTime.now();
    return formatter.formatForDisplay(
      now.toUtc(),
      deviceTimeZoneOffset: now.timeZoneOffset,
    );
  }

  /// Shows a centered dialog. Returns `true` when the user confirms the photo,
  /// `false` on Retake / back, or `null` if dismissed via the barrier.
  static Future<bool?> show(BuildContext context, {required File imageFile}) {
    return showDialog<bool>(
      context: context,
      barrierColor: AppColors.modalScrim,
      builder: (_) => SelfiePreviewScreen(imageFile: imageFile),
    );
  }

  @override
  Widget build(BuildContext context) {
    final maxHeight = MediaQuery.sizeOf(context).height * 0.9;

    return Dialog(
      backgroundColor: AppColors.surfaceCard,
      insetPadding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
        vertical: AppDimensions.space24,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight, maxWidth: 400),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            AppDimensions.space20,
            AppDimensions.space12,
            AppDimensions.space20,
            AppDimensions.space20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  IconButton(
                    onPressed: () => Navigator.pop(context, false),
                    icon: const Icon(
                      Icons.close_rounded,
                      color: AppColors.textSecondary,
                    ),
                    constraints: const BoxConstraints(
                      minWidth: 48,
                      minHeight: 48,
                    ),
                  ),
                  Expanded(
                    child: Text(
                      TripsStrings.selfieTitle,
                      textAlign: TextAlign.center,
                      style: AppTextStyles.titleMedium(),
                    ),
                  ),
                  const SizedBox(width: 48),
                ],
              ),
              const SizedBox(height: AppDimensions.space8),
              AspectRatio(
                aspectRatio: 3 / 4,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image.file(imageFile, fit: BoxFit.cover),
                      Positioned(
                        right: AppDimensions.space12,
                        bottom: AppDimensions.space12,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppDimensions.space8,
                            vertical: AppDimensions.space4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.snackbarBackground,
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusMd,
                            ),
                          ),
                          child: Text(
                            'TODAY • ${_selfieStamp()}',
                            style: AppTextStyles.caption(
                              color: AppColors.snackbarText,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              const SelfieChecklist(),
              const SizedBox(height: AppDimensions.space12),
              Text(
                TripsStrings.selfieDisclaimer,
                textAlign: TextAlign.center,
                style: AppTextStyles.caption(color: AppColors.textMuted),
              ),
              const SizedBox(height: AppDimensions.space20),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () => Navigator.pop(context, true),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: const Text(TripsStrings.useThisPhoto),
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () => Navigator.pop(context, false),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: Text(
                    TripsStrings.retake,
                    style: AppTextStyles.buttonMedium(
                      color: AppColors.textPrimary,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
