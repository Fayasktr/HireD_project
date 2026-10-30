import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:flutter/material.dart';

/// Status-driven trip card for the Trips list (home surface).
class TripCard extends StatelessWidget {
  const TripCard({
    super.key,
    required this.trip,
    required this.canCloseTrip,
    required this.onTap,
    this.hasCloseSelfie = false,
    this.onRaiseConcern,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final Trip trip;
  final bool canCloseTrip;
  final bool hasCloseSelfie;
  final VoidCallback onTap;
  final VoidCallback? onRaiseConcern;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: TripSurfaceCard(
        onTap: onTap,
        child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        TripsStrings.tripCodeLabel(trip.code),
                        style: AppTextStyles.titleSmall(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    TripStatusBadge(status: trip.status),
                  ],
                ),
                if (trip.latestConcern != null) ...[
                  const SizedBox(height: AppDimensions.space8),
                  _ConcernStatusBanner(concern: trip.latestConcern!),
                ],
                const SizedBox(height: AppDimensions.space8),
                Row(
                  children: [
                    const Icon(
                      Icons.schedule_rounded,
                      size: AppDimensions.iconSm,
                      color: AppColors.textSecondary,
                    ),
                    const SizedBox(width: AppDimensions.space6),
                    Expanded(
                      child: Text(
                        trip.scheduledLabel,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space12),
                TripRouteTimeline(
                  pickup: trip.pickupAddress,
                  drop: trip.dropAddress,
                  compact: true,
                  showLabels: false,
                ),
                const SizedBox(height: AppDimensions.space12),
                Text(
                  trip.company,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: AppDimensions.space8),
                Row(
                  children: [
                    TripPill(
                      icon: Icons.straighten_rounded,
                      label: '${trip.distanceKm.toStringAsFixed(0)} km',
                    ),
                    const SizedBox(width: AppDimensions.space8),
                    TripPill(
                      icon: Icons.timer_outlined,
                      label: 'ETA ${trip.etaMinutes} min',
                    ),
                  ],
                ),
                ..._buildActions(),
              ],
            ),
      ),
    );
  }

  List<Widget> _buildActions() {
    if (trip.status == TripStatus.assigned && trip.concernPending) {
      return const [];
    }
    if (trip.status == TripStatus.assigned && trip.canRaisePreTripConcern) {
      return [
        if (trip.startLocked) ...[
          const SizedBox(height: AppDimensions.space12),
          Row(
            children: [
              const Icon(
                Icons.lock_outline_rounded,
                size: AppDimensions.iconSm,
                color: AppColors.textMuted,
              ),
              const SizedBox(width: AppDimensions.space6),
              Expanded(
                child: Text(
                  '${TripsStrings.startUnlockHintPrefix}${trip.scheduledLabel}',
                  style: AppTextStyles.caption(color: AppColors.textMuted),
                ),
              ),
            ],
          ),
        ],
        const SizedBox(height: AppDimensions.space12),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(
            onPressed: onRaiseConcern,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.error,
              padding: EdgeInsets.zero,
              minimumSize: const Size(48, 48),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text(
              TripsStrings.raiseConcern,
              style: AppTextStyles.bodySmall(
                color: AppColors.error,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ];
    }
    if (trip.isOngoing) {
      return [
        const SizedBox(height: AppDimensions.space16),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: onAddExpense,
                icon: const Icon(Icons.receipt_long_outlined, size: 18),
                label: const Text(TripsStrings.addExpense),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(48, 48),
                  foregroundColor: AppColors.textPrimary,
                  side: const BorderSide(color: AppColors.borderDefault),
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: FilledButton.icon(
                onPressed: canCloseTrip ? onCloseTrip : null,
                icon: Icon(
                  canCloseTrip
                      ? Icons.check_circle_outline
                      : Icons.lock_outline_rounded,
                  size: 18,
                ),
                label: Text(
                  hasCloseSelfie
                      ? TripsStrings.verifyOtp
                      : TripsStrings.closeTrip,
                ),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
              ),
            ),
          ],
        ),
      ];
    }
    return const [];
  }
}

class _ConcernStatusBanner extends StatelessWidget {
  const _ConcernStatusBanner({required this.concern});

  final TripLatestConcern concern;

  @override
  Widget build(BuildContext context) {
    final (bg, border, fg, icon, title) = switch (concern.status) {
      ConcernStatus.pendingReview => (
        AppColors.warningBannerFill,
        AppColors.warningBannerBorder,
        AppColors.warningText,
        Icons.hourglass_top_rounded,
        TripsStrings.concernUnderReview,
      ),
      ConcernStatus.approved => (
        AppColors.successLight,
        AppColors.successBorder,
        AppColors.successText,
        Icons.check_circle_outline_rounded,
        TripsStrings.concernApproved,
      ),
      ConcernStatus.rejected => (
        AppColors.errorLight,
        AppColors.errorBorder,
        AppColors.errorText,
        Icons.cancel_outlined,
        TripsStrings.concernRejected,
      ),
    };

    final typeLabel = concern.type == ConcernType.emergency
        ? TripsStrings.concernTypeEmergency
        : TripsStrings.concernTypePreTrip;
    final reasonLabel = TripsStrings.concernReasonLabel(concern.reason);
    final detail = '$typeLabel · $reasonLabel';
    final remark = concern.remark?.trim();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space8,
        vertical: AppDimensions.space8,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: AppDimensions.iconSm, color: fg),
          const SizedBox(width: AppDimensions.space6),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTextStyles.caption(
                    color: fg,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  detail,
                  style: AppTextStyles.caption(
                    color: fg,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                if (remark != null && remark.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    remark,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: AppTextStyles.caption(color: fg),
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
