import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_b2c_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:material_ui/material_ui.dart';

/// Entity / category / B2C type chips for trip details.
///
/// Wraps on narrow widths so type chips never overflow the header.
class TripTypeChips extends StatelessWidget {
  const TripTypeChips({super.key, required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: AppDimensions.space8,
      runSpacing: AppDimensions.space8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        TripPill(
          label: TripsStrings.entityTypeLabel(trip.entityType),
          tone: trip.isB2c ? TripPillTone.info : TripPillTone.brand,
          icon: trip.isB2c
              ? Icons.person_outline_rounded
              : Icons.apartment_rounded,
        ),
        TripPill(
          label: TripsStrings.categoryLabel(trip.category),
          tone: _categoryTone(trip.category),
          icon: _categoryIcon(trip.category),
        ),
        if (trip.b2cType != null)
          TripPill(
            label: TripsStrings.b2cTypeLabel(trip.b2cType!),
            tone: TripPillTone.neutral,
            icon: trip.b2cType == TripB2cType.roundTrip
                ? Icons.sync_rounded
                : Icons.arrow_right_alt_rounded,
          ),
        if (trip.category == TripCategory.otherWorks) ...[
          if (trip.workType != null && trip.workType!.trim().isNotEmpty)
            TripPill(
              label: trip.workType!.trim(),
              tone: TripPillTone.neutral,
              icon: Icons.handyman_outlined,
            ),
          TripPill(
            label: trip.otpRequired
                ? TripsStrings.otpRequiredBadge
                : TripsStrings.otpNotRequiredBadge,
            tone: trip.otpRequired
                ? TripPillTone.warning
                : TripPillTone.neutral,
            icon: trip.otpRequired
                ? Icons.lock_outline_rounded
                : Icons.lock_open_rounded,
          ),
        ],
      ],
    );
  }

  static TripPillTone _categoryTone(TripCategory category) {
    return switch (category) {
      TripCategory.delivery => TripPillTone.brand,
      TripCategory.returnTrip => TripPillTone.info,
      TripCategory.vehicleChange => TripPillTone.warning,
      TripCategory.otherWorks => TripPillTone.neutral,
    };
  }

  static IconData _categoryIcon(TripCategory category) {
    return switch (category) {
      TripCategory.delivery => Icons.local_shipping_outlined,
      TripCategory.returnTrip => Icons.undo_rounded,
      TripCategory.vehicleChange => Icons.swap_horiz_rounded,
      TripCategory.otherWorks => Icons.handyman_outlined,
    };
  }
}
