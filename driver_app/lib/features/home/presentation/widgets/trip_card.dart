import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/closure_action_label.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Status-driven trip card for the Trips list.
class TripCard extends StatelessWidget {
  const TripCard({
    super.key,
    required this.trip,
    required this.canCloseTrip,
    required this.onTap,
    this.hasCloseSelfie = false,
    this.hasClosureEvidence = false,
    this.closureProgress,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final Trip trip;
  final bool canCloseTrip;
  final bool hasCloseSelfie;
  final bool hasClosureEvidence;
  final ClosureProgress? closureProgress;
  final VoidCallback onTap;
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
                    style: AppTextStyles.dataMono(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                TripStatusBadge(status: trip.status),
              ],
            ),
            const SizedBox(height: AppDimensions.space8),
            Row(
              children: [
                const Icon(
                  Icons.schedule_rounded,
                  size: AppDimensions.iconXs,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: AppDimensions.space6),
                Expanded(
                  child: Text(
                    trip.scheduledLabel,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppDimensions.space12),
            TripRouteTimeline(
              pickup: trip.cardPickupLabel,
              drop: trip.cardDropLabel,
              compact: true,
              showLabels: false,
            ),
            const SizedBox(height: AppDimensions.space12),
            Text(
              trip.company,
              style: AppTextStyles.caption(
                color: AppColors.textSecondary,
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
    if (trip.status == TripStatus.assigned) {
      if (!trip.startLocked) return const [];
      return [
        const SizedBox(height: AppDimensions.space12),
        Row(
          children: [
            const Icon(
              Icons.lock_outline_rounded,
              size: AppDimensions.iconXs,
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
      ];
    }
    if (trip.isOngoing) {
      return [
        const SizedBox(height: AppDimensions.space16),
        const Divider(height: 1, color: AppColors.divider),
        const SizedBox(height: AppDimensions.space12),
        if (!canCloseTrip) ...[
          AppButton(
            label: TripsStrings.addExpense,
            onPressed: onAddExpense,
            compact: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            TripsStrings.logExpensesFirst,
            style: AppTextStyles.caption(color: AppColors.textMuted),
          ),
        ] else
          Row(
            children: [
              Expanded(
                child: AppButton(
                  label: TripsStrings.addExpense,
                  onPressed: onAddExpense,
                  variant: AppButtonVariant.secondary,
                  compact: true,
                ),
              ),
              const SizedBox(width: AppDimensions.space8),
              Expanded(
                child: AppButton(
                  label: closureCloseButtonLabel(
                    closureProgress: closureProgress ?? trip.closureProgress,
                    hasClosureEvidence: hasClosureEvidence,
                    hasCloseSelfie: hasCloseSelfie,
                  ),
                  onPressed: onCloseTrip,
                  compact: true,
                ),
              ),
            ],
          ),
      ];
    }
    return const [];
  }
}
