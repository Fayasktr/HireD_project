import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/outcome_badge.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:material_ui/material_ui.dart';

/// Hero card at the top of Trip history details: code, schedule and outcome.
class TripHeaderCard extends StatelessWidget {
  const TripHeaderCard({
    super.key,
    required this.data,
  });

  final TripHeaderViewData data;

  @override
  Widget build(BuildContext context) {
    final outcome = data.outcome;

    return Semantics(
      label: data.semanticLabel,
      child: AppSurfaceCard(
        child: Row(
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 260),
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: outcome.fillColor,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
              child: Icon(
                Icons.route_rounded,
                size: 22,
                color: outcome.dotColor,
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    data.tripCodeLabel,
                    style: AppTextStyles.dataMono(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Row(
                    children: [
                      const Icon(
                        Icons.calendar_today_outlined,
                        size: AppDimensions.iconXs,
                        color: AppColors.textSecondary,
                      ),
                      const SizedBox(width: AppDimensions.space8),
                      Expanded(
                        child: Text(
                          data.scheduleLabel,
                          style: AppTextStyles.bodySmall(
                            color: AppColors.textSecondary,
                            fontWeight: FontWeight.w500,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: AppDimensions.space8),
            OutcomeBadge(presentation: outcome),
          ],
        ),
      ),
    );
  }
}
