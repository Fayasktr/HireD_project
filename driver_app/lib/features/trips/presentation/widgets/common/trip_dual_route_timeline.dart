import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:material_ui/material_ui.dart';

/// Stacked Leg 1 + Leg 2 route timelines for Vehicle Change parents.
class TripDualRouteTimeline extends StatelessWidget {
  const TripDualRouteTimeline({
    super.key,
    required this.trip,
    this.compact = false,
  });

  final Trip trip;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final legs = trip.sortedLegs;
    if (legs.isEmpty && trip.hasVehicleChangeDetails) {
      return _buildVehicleChangeLegs(context);
    }
    if (legs.isEmpty) {
      return TripRouteTimeline(
        pickup: compact ? trip.cardPickupLabel : trip.pickupAddress,
        drop: compact ? trip.cardDropLabel : trip.dropAddress,
        compact: compact,
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < legs.length; i++) ...[
          if (i > 0) SizedBox(height: compact ? 12 : 16),
          Text(
            TripsStrings.vehicleChangeLegLabel(legs[i].legIndex),
            style: AppTextStyles.caption(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          TripRouteTimeline(
            pickup: compact
                ? legs[i].cardPickupLabel
                : legs[i].pickupAddress,
            drop: compact ? legs[i].cardDropLabel : legs[i].dropAddress,
            pickupCaption: legs[i].startedAt != null
                ? TripsStrings.startedPrefix
                : null,
            dropCaption: legs[i].completedAt != null
                ? TripsStrings.closedPrefix
                : null,
            compact: compact,
          ),
          if (legs[i].vehicleNeeded.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space6),
            Text(
              legs[i].vehicleNeeded,
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
        ],
      ],
    );
  }

  // Flat payload legs: each leg names its vehicle and route stats.
  Widget _buildVehicleChangeLegs(BuildContext context) {
    final legs = trip.sortedVehicleChangeLegs;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < legs.length; i++) ...[
          if (i > 0) SizedBox(height: compact ? 12 : 16),
          Text(
            TripsStrings.vehicleChangeLegLabel(legs[i].legIndex),
            style: AppTextStyles.caption(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          TripRouteTimeline(
            pickup: legs[i].pickupAddress,
            drop: legs[i].dropAddress,
            compact: compact,
          ),
          if (legs[i].vehicle != null) ...[
            const SizedBox(height: AppDimensions.space6),
            Text(
              legs[i].vehicle!.label,
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
          const SizedBox(height: AppDimensions.space4),
          Text(
            TripsStrings.legDistanceEta(legs[i].distanceKm, legs[i].etaMinutes),
            style: AppTextStyles.caption(color: AppColors.textSecondary),
          ),
        ],
      ],
    );
  }
}
