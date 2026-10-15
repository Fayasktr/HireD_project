import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/trip_history_concern_banner.dart';
import 'package:flutter/material.dart';

/// Single trip row on the Trip history list.
///
/// Pass [concernStatus] + [concernMessage] when the trip-history API reports a
/// raised concern (declined / under review / accepted). Omit both when there
/// is no concern — the banner is then hidden.
class TripHistoryCard extends StatelessWidget {
  const TripHistoryCard({
    super.key,
    required this.tripId,
    required this.scheduleLabel,
    required this.origin,
    required this.destination,
    required this.payoutAmount,
    this.dateHeader,
    this.statusLabel = HistoryStrings.statusClosed,
    this.concernStatus,
    this.concernMessage,
    this.onDetailsTap,
  });

  /// Optional group label above the card (e.g. "Today · Sat, 3 Oct").
  final String? dateHeader;
  final String tripId;
  final String scheduleLabel;
  final String origin;
  final String destination;
  final String payoutAmount;
  final String statusLabel;

  /// When non-null, shows the concern banner. Pair with [concernMessage].
  final TripConcernStatus? concernStatus;
  final String? concernMessage;
  final VoidCallback? onDetailsTap;

  bool get _showConcern =>
      concernStatus != null &&
      concernMessage != null &&
      concernMessage!.trim().isNotEmpty;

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
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
        Container(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: Padding(
            padding: const EdgeInsets.all(AppDimensions.space16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Text(
                        tripId,
                        style: AppTextStyles.titleMedium(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    TripStatusBadge(label: statusLabel),
                  ],
                ),
                const SizedBox(height: AppDimensions.space12),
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
                        scheduleLabel,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.textSecondary,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space16),
                _RouteRow(origin: origin, destination: destination),
                if (_showConcern) ...[
                  const SizedBox(height: AppDimensions.space12),
                  TripHistoryConcernBanner(
                    status: concernStatus!,
                    message: concernMessage!,
                  ),
                ],
                const SizedBox(height: AppDimensions.space16),
                const Divider(
                  height: 1,
                  thickness: 1,
                  color: AppColors.divider,
                ),
                const SizedBox(height: AppDimensions.space12),
                _PayoutFooter(
                  payoutAmount: payoutAmount,
                  onDetailsTap: onDetailsTap,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class TripStatusBadge extends StatelessWidget {
  const TripStatusBadge({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.successLight,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.successBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space10,
          vertical: AppDimensions.space2,
        ),
        child: Text(
          label,
          style: AppTextStyles.statusBadge(color: AppColors.successText),
        ),
      ),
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
              fontWeight: FontWeight.w700,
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
          size: 16,
          color: AppColors.primary,
        ),
        const SizedBox(width: AppDimensions.space4),
        Flexible(
          child: Text(
            destination,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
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
    required this.payoutAmount,
    this.onDetailsTap,
  });

  final String payoutAmount;
  final VoidCallback? onDetailsTap;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Row(
            children: [
              const Icon(
                Icons.check_circle_outline,
                size: 18,
                color: AppColors.successDark,
              ),
              const SizedBox(width: AppDimensions.space6),
              Flexible(
                child: Text(
                  HistoryStrings.payoutCredited(payoutAmount),
                  style: AppTextStyles.bodySmall(
                    color: AppColors.successDark,
                    fontWeight: FontWeight.w600,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        GestureDetector(
          onTap: onDetailsTap,
          child: Text(
            HistoryStrings.detailsAction,
            style: AppTextStyles.bodySmall(
              color: AppColors.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
