import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip_location.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

/// Non-editable map preview with pickup/drop markers and Open in Maps.
///
/// [bottomInset] lifts the Open in Maps pill so it clears any sheet that
/// overlaps the bottom edge of the map.
class TripMapPreview extends StatelessWidget {
  const TripMapPreview({
    super.key,
    required this.pickup,
    required this.drop,
    required this.onOpenInMaps,
    this.height = 220,
    this.bottomInset = 0,
  });

  final TripLocation pickup;
  final TripLocation drop;
  final VoidCallback onOpenInMaps;
  final double height;
  final double bottomInset;

  @override
  Widget build(BuildContext context) {
    final pickupPoint = LatLng(pickup.latitude, pickup.longitude);
    final dropPoint = LatLng(drop.latitude, drop.longitude);
    final bounds = LatLngBounds(pickupPoint, dropPoint);

    return SizedBox(
      height: height,
      width: double.infinity,
      child: Stack(
        children: [
          RepaintBoundary(
            child: FlutterMap(
              options: MapOptions(
              initialCameraFit: CameraFit.bounds(
                bounds: bounds,
                padding: EdgeInsets.fromLTRB(56, 96, 56, 56 + bottomInset),
              ),
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.none,
              ),
              onTap: (_, _) => onOpenInMaps(),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.hired.driver_app',
              ),
              PolylineLayer(
                polylines: [
                  Polyline(
                    points: [pickupPoint, dropPoint],
                    color: AppColors.surfaceCard,
                    strokeWidth: 8,
                  ),
                  Polyline(
                    points: [pickupPoint, dropPoint],
                    color: AppColors.primary,
                    strokeWidth: 4,
                  ),
                ],
              ),
              MarkerLayer(
                markers: [
                  Marker(
                    point: pickupPoint,
                    width: 28,
                    height: 28,
                    child: const _PickupMarker(),
                  ),
                  Marker(
                    point: dropPoint,
                    width: 40,
                    height: 40,
                    alignment: Alignment.topCenter,
                    child: const _DropMarker(),
                  ),
                ],
              ),
            ],
          ),
        ),
          Positioned(
            right: AppDimensions.space12,
            bottom: AppDimensions.space12 + bottomInset,
            child: _OpenInMapsPill(onTap: onOpenInMaps),
          ),
        ],
      ),
    );
  }
}

class _PickupMarker extends StatelessWidget {
  const _PickupMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.success,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.surfaceCard, width: 3),
        boxShadow: [
          BoxShadow(
            color: AppColors.textPrimary.withValues(alpha: 0.25),
            blurRadius: 6,
          ),
        ],
      ),
    );
  }
}

class _DropMarker extends StatelessWidget {
  const _DropMarker();

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.primary,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.surfaceCard, width: 3),
        boxShadow: [
          BoxShadow(
            color: AppColors.textPrimary.withValues(alpha: 0.25),
            blurRadius: 6,
          ),
        ],
      ),
      child: const Icon(
        Icons.flag_rounded,
        size: 18,
        color: AppColors.onPrimary,
      ),
    );
  }
}

class _OpenInMapsPill extends StatelessWidget {
  const _OpenInMapsPill({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return TripPressScale(
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          boxShadow: [
            BoxShadow(
              color: AppColors.textPrimary.withValues(alpha: 0.18),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Material(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          child: InkWell(
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            onTap: () {
              TripMotion.tap();
              onTap();
            },
            child: Container(
              constraints: const BoxConstraints(minHeight: 44),
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
                vertical: AppDimensions.space8,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.near_me_rounded,
                    size: 18,
                    color: AppColors.onPrimary,
                  ),
                  const SizedBox(width: AppDimensions.space6),
                  Text(
                    TripsStrings.openInMaps,
                    style: AppTextStyles.buttonMedium(
                      color: AppColors.onPrimary,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
