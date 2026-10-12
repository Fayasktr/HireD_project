import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

/// Non-editable map preview with pickup/drop markers and Open in Maps.
class TripMapPreview extends StatelessWidget {
  const TripMapPreview({
    super.key,
    required this.pickup,
    required this.drop,
    required this.onOpenInMaps,
    this.height = 220,
  });

  final TripLatLng pickup;
  final TripLatLng drop;
  final VoidCallback onOpenInMaps;
  final double height;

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
          FlutterMap(
            options: MapOptions(
              initialCameraFit: CameraFit.bounds(
                bounds: bounds,
                padding: const EdgeInsets.all(48),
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
                    color: AppColors.info,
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
                    child: const Icon(
                      Icons.circle,
                      color: AppColors.success,
                      size: 18,
                    ),
                  ),
                  Marker(
                    point: dropPoint,
                    width: 32,
                    height: 32,
                    child: const Icon(
                      Icons.location_on,
                      color: AppColors.primary,
                      size: 28,
                    ),
                  ),
                ],
              ),
            ],
          ),
          Positioned(
            right: AppDimensions.space12,
            bottom: AppDimensions.space12,
            child: Material(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              child: InkWell(
                onTap: onOpenInMaps,
                borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                child: Container(
                  constraints: const BoxConstraints(minHeight: 48),
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppDimensions.space12,
                    vertical: AppDimensions.space8,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                    border: Border.all(color: AppColors.info),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.near_me_rounded,
                        size: 18,
                        color: AppColors.info,
                      ),
                      const SizedBox(width: AppDimensions.space6),
                      Text(
                        TripsStrings.openInMaps,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.info,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
