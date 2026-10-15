import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/issue_strip.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/outcome_badge.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:flutter/material.dart';

/// Single trip row on the Trip history list.
class TripHistoryCard extends StatelessWidget {
  const TripHistoryCard({
    super.key,
    required this.viewModel,
    this.dateHeader,
    this.onTap,
  });

  /// Optional group label above the card (e.g. "Today · Sat, 3 Oct").
  final String? dateHeader;
  final HistoryTripViewModel viewModel;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      spacing: AppDimensions.space12,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (dateHeader != null)
          Text(
            dateHeader!,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        Material(
          color: AppColors.surfaceCard,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            child: Semantics(
              button: true,
              label: viewModel.semanticLabel,
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppDimensions.space16),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                  border: Border.all(color: AppColors.borderDefault),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            viewModel.tripCodeLabel,
                            style: AppTextStyles.titleMedium(
                              color: AppColors.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: AppDimensions.space8),
                        OutcomeBadge(presentation: viewModel.outcome),
                      ],
                    ),
                    const SizedBox(height: AppDimensions.space6),
                    Row(
                      children: [
                        const Icon(
                          Icons.calendar_today_outlined,
                          size: 16,
                          color: AppColors.textSecondary,
                        ),
                        const SizedBox(width: AppDimensions.space8),
                        Expanded(
                          child: Text(
                            viewModel.scheduleLabel,
                            style: AppTextStyles.bodySmall(
                              color: AppColors.textSecondary,
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppDimensions.space10),
                    _RouteRow(
                      origin: viewModel.pickup,
                      destination: viewModel.destination,
                    ),
                    if (viewModel.issueStrip != null) ...[
                      const SizedBox(height: AppDimensions.space12),
                      IssueStrip(data: viewModel.issueStrip!),
                    ],
                    const SizedBox(height: AppDimensions.space12),
                    const Divider(
                      height: 1,
                      thickness: 1,
                      color: AppColors.divider,
                    ),
                    const SizedBox(height: AppDimensions.space12),
                    _PayoutFooter(
                      text: viewModel.payoutText,
                      textColor: viewModel.payoutTextColor,
                      icon: viewModel.payoutIcon,
                      iconColor: viewModel.payoutIconColor,
                      onDetailsTap: onTap,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _RouteRow extends StatelessWidget {
  const _RouteRow({
    required this.origin,
    required this.destination,
  });

  final String origin;
  final String destination;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: const BoxDecoration(
            color: AppColors.success,
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: AppDimensions.space6),
        Flexible(
          child: Text(
            origin,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
            overflow: TextOverflow.ellipsis,
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        const Icon(
          Icons.arrow_forward,
          size: 16,
          color: AppColors.textMuted,
        ),
        const SizedBox(width: AppDimensions.space8),
        const Icon(
          Icons.location_on_outlined,
          size: 14,
          color: AppColors.primary,
        ),
        const SizedBox(width: AppDimensions.space4),
        Flexible(
          child: Text(
            destination,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}

class _PayoutFooter extends StatelessWidget {
  const _PayoutFooter({
    required this.text,
    required this.textColor,
    required this.icon,
    required this.iconColor,
    this.onDetailsTap,
  });

  final String text;
  final Color textColor;
  final IconData icon;
  final Color iconColor;
  final VoidCallback? onDetailsTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 20,
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Icon(icon, size: 16, color: iconColor),
                const SizedBox(width: AppDimensions.space6),
                Expanded(
                  child: Text(
                    text,
                    style: AppTextStyles.bodySmall(
                      color: textColor,
                      fontWeight: FontWeight.w600,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          InkWell(
            onTap: onDetailsTap,
            borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space4,
                vertical: AppDimensions.space2,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    HistoryStrings.detailsAction,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const Icon(
                    Icons.chevron_right,
                    size: 16,
                    color: AppColors.primary,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
