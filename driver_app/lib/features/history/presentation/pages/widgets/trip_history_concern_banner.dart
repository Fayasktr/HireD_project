import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Outcome of a driver-raised concern on a past trip (from trip-history API).
enum TripConcernStatus {
  underReview,
  declined,
  accepted,
}

extension TripConcernStatusX on TripConcernStatus {
  String get label {
    switch (this) {
      case TripConcernStatus.underReview:
        return HistoryStrings.concernStatusUnderReview;
      case TripConcernStatus.declined:
        return HistoryStrings.concernStatusDeclined;
      case TripConcernStatus.accepted:
        return HistoryStrings.concernStatusAccepted;
    }
  }

  Color get accentColor {
    switch (this) {
      case TripConcernStatus.underReview:
        return AppColors.warningDark;
      case TripConcernStatus.declined:
        return AppColors.error;
      case TripConcernStatus.accepted:
        return AppColors.successDark;
    }
  }

  Color get fillColor {
    switch (this) {
      case TripConcernStatus.underReview:
        return AppColors.warningLight;
      case TripConcernStatus.declined:
        return AppColors.errorFillTint;
      case TripConcernStatus.accepted:
        return AppColors.successLight;
    }
  }

  Color get titleColor {
    switch (this) {
      case TripConcernStatus.underReview:
        return AppColors.warningText;
      case TripConcernStatus.declined:
        return AppColors.errorText;
      case TripConcernStatus.accepted:
        return AppColors.successText;
    }
  }

  IconData get icon {
    switch (this) {
      case TripConcernStatus.underReview:
        return Icons.hourglass_top_rounded;
      case TripConcernStatus.declined:
        return Icons.cancel;
      case TripConcernStatus.accepted:
        return Icons.check_circle;
    }
  }
}

/// Inline concern status strip shown on trip history cards when a concern exists.
class TripHistoryConcernBanner extends StatelessWidget {
  const TripHistoryConcernBanner({
    super.key,
    required this.status,
    required this.message,
  });

  final TripConcernStatus status;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: status.fillColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            status.icon,
            size: AppDimensions.iconSm,
            color: status.accentColor,
          ),
          const SizedBox(width: AppDimensions.space8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  HistoryStrings.concernTitle(status.label),
                  style: AppTextStyles.bodySmall(
                    color: status.titleColor,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  message,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
