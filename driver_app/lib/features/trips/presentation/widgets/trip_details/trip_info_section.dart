import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:material_ui/material_ui.dart';

/// Company / vehicle / schedule facts plus optional dispatcher notes.
class TripInfoSection extends StatelessWidget {
  const TripInfoSection({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    final hasNotes = trip.notes != null && trip.notes!.trim().isNotEmpty;

    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TripSectionHeader(
            icon: Icons.info_outline_rounded,
            title: TripsStrings.tripInfoTitle,
          ),
          const SizedBox(height: AppDimensions.space12),
          _InfoRow(
            icon: Icons.category_outlined,
            label: TripsStrings.tripTypeLabel,
            value: TripsStrings.tripTypeSummary(trip),
          ),
          if (trip.workType != null && trip.workType!.trim().isNotEmpty) ...[
            const Divider(height: 1, color: AppColors.divider),
            _InfoRow(
              icon: Icons.handyman_outlined,
              label: TripsStrings.workTypeLabel,
              value: trip.workType!.trim(),
            ),
          ],
          const Divider(height: 1, color: AppColors.divider),
          _InfoRow(
            icon: Icons.business_rounded,
            label: TripsStrings.companyLabel,
            value: trip.company,
          ),
          const Divider(height: 1, color: AppColors.divider),
          _InfoRow(
            icon: Icons.directions_car_filled_outlined,
            label: TripsStrings.vehicleNeededLabel,
            value: trip.vehicle?.label ?? trip.vehicleNeeded,
          ),
          if (trip.secondaryVehicle != null) ...[
            const Divider(height: 1, color: AppColors.divider),
            _InfoRow(
              icon: Icons.directions_car_filled_outlined,
              label: TripsStrings.secondaryVehicleLabel,
              value: trip.secondaryVehicle!.label,
            ),
          ],
          for (final leg in trip.sortedVehicleChangeLegs) ...[
            const Divider(height: 1, color: AppColors.divider),
            _InfoRow(
              icon: Icons.route_outlined,
              label: TripsStrings.vehicleChangeLegLabel(leg.legIndex),
              value: leg.routeLabel,
              subtitle: [
                if (leg.vehicle != null) leg.vehicle!.label,
                TripsStrings.legDistanceEta(leg.distanceKm, leg.etaMinutes),
              ].join(' · '),
            ),
          ],
          const Divider(height: 1, color: AppColors.divider),
          _InfoRow(
            icon: Icons.event_rounded,
            label: TripsStrings.scheduledLabelTitle,
            value: trip.scheduledLabel,
          ),
          if (hasNotes) ...[
            const SizedBox(height: AppDimensions.space12),
            _Notes(text: trip.notes!.trim()),
          ],
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
    this.subtitle,
  });

  final IconData icon;
  final String label;
  final String value;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppDimensions.space12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: AppColors.surfaceAlt,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(icon, size: 18, color: AppColors.textSecondary),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: AppTextStyles.caption(color: AppColors.textMuted),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (subtitle != null && subtitle!.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    style: AppTextStyles.caption(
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

class _Notes extends StatelessWidget {
  const _Notes({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: AppColors.warningLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.warningBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.sticky_note_2_outlined,
                size: 16,
                color: AppColors.warningDark,
              ),
              const SizedBox(width: AppDimensions.space6),
              Text(
                TripsStrings.notesOverline,
                style: AppTextStyles.overline(color: AppColors.warningDark),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            text,
            style: AppTextStyles.bodySmall(
              color: AppColors.warningText,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
