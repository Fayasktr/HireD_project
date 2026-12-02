import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:material_ui/material_ui.dart';

/// Tinted issue strip for History list cards (resolved issues only).
///
/// Additive to [TripHistoryConcernBanner] — prefer this for new list wiring.
class IssueStrip extends StatelessWidget {
  const IssueStrip({
    super.key,
    required this.data,
  });

  final IssueStripViewData data;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space12,
        vertical: AppDimensions.space10,
      ),
      decoration: BoxDecoration(
        color: data.fillColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: AppColors.surface.withValues(alpha: 0.85),
              shape: BoxShape.circle,
            ),
            child: Icon(
              data.icon,
              size: 16,
              color: data.iconColor,
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  data.titleLine,
                  style: AppTextStyles.bodySmall(
                    color: data.titleColor,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (data.note != null) ...[
                  const SizedBox(height: 2),
                  Text(
                    data.note!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
