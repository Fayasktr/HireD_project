import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_type_chips.dart';
import 'package:material_ui/material_ui.dart';

/// Trip code, status, classification chips, and schedule line.
class TripDetailsHeader extends StatelessWidget {
  const TripDetailsHeader({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    final isCompact = ResponsiveLayout.isCompact(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (isCompact) ...[
          Text(
            TripsStrings.tripCodeLabel(trip.code),
            style: AppTextStyles.dataMono(
              fontWeight: FontWeight.w600,
              fontSize: 17,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          TripStatusBadge(status: trip.status),
        ] else
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  TripsStrings.tripCodeLabel(trip.code),
                  style: AppTextStyles.dataMono(
                    fontWeight: FontWeight.w600,
                    fontSize: 17,
                  ),
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              TripStatusBadge(status: trip.status),
            ],
          ),
        const SizedBox(height: AppDimensions.space12),
        TripTypeChips(trip: trip),
        const SizedBox(height: AppDimensions.space12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.schedule_rounded,
              size: AppDimensions.iconSm,
              color: AppColors.textSecondary,
            ),
            const SizedBox(width: AppDimensions.space6),
            Expanded(
              child: Text(
                '${trip.scheduledLabel} · ${trip.company}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
