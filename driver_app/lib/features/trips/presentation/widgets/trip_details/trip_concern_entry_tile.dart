import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:flutter/material.dart';

/// Which concern flow a [TripConcernEntryTile] opens.
enum TripConcernEntryKind { preTrip, emergency }

/// Tappable tile that opens the pre-trip concern or emergency sheet.
class TripConcernEntryTile extends StatelessWidget {
  const TripConcernEntryTile({
    super.key,
    required this.kind,
    required this.onPressed,
  });

  final TripConcernEntryKind kind;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final isEmergency = kind == TripConcernEntryKind.emergency;
    final prompt = isEmergency
        ? TripsStrings.emergencyPrefix
        : TripsStrings.cannotMakeTrip;
    final action = isEmergency
        ? TripsStrings.reportEmergency
        : TripsStrings.raiseConcern;

    return TripPressScale(
      pressedScale: 0.985,
      child: Material(
        color: AppColors.errorLight,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          side: const BorderSide(color: AppColors.errorBorder),
        ),
        child: InkWell(
          customBorder: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          ),
          onTap: () {
            TripMotion.tap();
            onPressed();
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space16,
              vertical: AppDimensions.space12,
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceCard,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                  child: Icon(
                    isEmergency
                        ? Icons.emergency_outlined
                        : Icons.report_problem_outlined,
                    color: AppColors.error,
                    size: 22,
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        prompt,
                        style: AppTextStyles.caption(
                          color: AppColors.errorText,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        action,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.errorText,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(
                  Icons.chevron_right_rounded,
                  color: AppColors.errorText,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
