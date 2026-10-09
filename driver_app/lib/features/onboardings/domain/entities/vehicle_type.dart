import 'package:driver_app/core/constants/app_assets.dart';

/// Selectable vehicle categories for driver onboarding.
enum VehicleType {
  hatchback(
    label: 'Hatchback',
    iconAsset: AppAssets.vehicleHatchback,
    apiValue: 'HATCHBACK',
  ),
  sedan(
    label: 'Sedan',
    iconAsset: AppAssets.vehicleSedan,
    apiValue: 'SEDAN',
  ),
  suvXl(
    label: 'SUV / XL',
    iconAsset: AppAssets.vehicleSuv,
    apiValue: 'SUV_XL',
  ),
  van(
    label: 'Van',
    iconAsset: AppAssets.vehicleVan,
    apiValue: 'VAN',
  ),
  traveller(
    label: 'Traveller',
    iconAsset: AppAssets.vehicleTraveller,
    apiValue: 'TRAVELLER',
  ),
  luxury(
    label: 'Luxury',
    iconAsset: AppAssets.vehicleLuxury,
    apiValue: 'LUXURY',
  );

  const VehicleType({
    required this.label,
    required this.iconAsset,
    required this.apiValue,
  });

  final String label;
  final String iconAsset;

  /// Value sent as `vehicleType` to the onboarding API.
  final String apiValue;
}
