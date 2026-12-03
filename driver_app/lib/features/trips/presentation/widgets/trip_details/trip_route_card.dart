import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_dual_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:material_ui/material_ui.dart';

/// Route section: pickup → drop timeline with distance and ETA stats.
class TripRouteCard extends StatelessWidget {
  const TripRouteCard({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    // Parent exchange legs win; flat payloads sum vehicleChangeDetails legs.
    final isVc = trip.isVehicleChangeExchange || trip.hasVehicleChangeDetails;
    final distance = trip.isVehicleChangeExchange
        ? trip.sortedLegs.fold<double>(0, (sum, l) => sum + l.distanceKm)
        : trip.hasVehicleChangeDetails
        ? trip.sortedVehicleChangeLegs.fold<double>(
            0,
            (sum, l) => sum + l.distanceKm,
          )
        : trip.distanceKm;
    final eta = trip.isVehicleChangeExchange
        ? trip.sortedLegs.fold<int>(0, (sum, l) => sum + l.etaMinutes)
        : trip.hasVehicleChangeDetails
        ? trip.sortedVehicleChangeLegs.fold<int>(
            0,
            (sum, l) => sum + l.etaMinutes,
          )
        : trip.etaMinutes;

    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TripSectionHeader(
            icon: Icons.route_rounded,
            title: TripsStrings.routeTitle,
          ),
          const SizedBox(height: AppDimensions.space16),
          if (isVc)
            TripDualRouteTimeline(trip: trip)
          else
            TripRouteTimeline(
              pickup: trip.pickupAddress,
              drop: trip.dropAddress,
            ),
          const SizedBox(height: AppDimensions.space16),
          Row(
            children: [
              Expanded(
                child: _Stat(
                  icon: Icons.straighten_rounded,
                  value: '${distance.toStringAsFixed(0)} km',
                  label: TripsStrings.distanceLabel,
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: _Stat(
                  icon: Icons.timer_outlined,
                  value: '$eta min',
                  label: TripsStrings.etaLabel,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.icon, required this.value, required this.label});

  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space12,
        vertical: AppDimensions.space12,
      ),
      decoration: BoxDecoration(
        color: AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
      ),
      child: Row(
        children: [
          Icon(icon, size: AppDimensions.iconSm, color: AppColors.textSecondary),
          const SizedBox(width: AppDimensions.space10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: AppTextStyles.dataMono(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  label,
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
