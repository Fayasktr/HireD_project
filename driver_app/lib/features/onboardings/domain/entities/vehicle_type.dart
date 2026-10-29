import 'package:driver_app/core/constants/app_assets.dart';

/// Broad vehicle categories a HireD driver can operate.
///
/// These are everyday business-vehicle groups — not car body styles
/// (hatchback / sedan / SUV). Drivers pick what they know how to drive.
enum VehicleType {
  car(
    label: 'Car',
    description:
        'A normal passenger car of any size — hatchback, sedan, SUV, or '
        'similar. Used for office staff, guests, and city trips.',
    iconAsset: AppAssets.vehicleSedan,
    apiValue: 'CAR',
  ),
  pickup(
    label: 'Pickup',
    description:
        'An open-bed pickup truck for light goods, equipment, or materials. '
        'Common for shops, sites, and small deliveries.',
    iconAsset: AppAssets.vehicleSuv,
    apiValue: 'PICKUP',
  ),
  van(
    label: 'Van',
    description:
        'A closed van for cargo or a small group of people. Typical for '
        'courier, warehouse, and local commercial runs.',
    iconAsset: AppAssets.vehicleVan,
    apiValue: 'VAN',
  ),
  traveller(
    label: 'Traveller',
    description:
        'A Tempo Traveller–style multi-seat van for teams, tours, or '
        'airport transfers with more passengers than a car.',
    iconAsset: AppAssets.vehicleTraveller,
    apiValue: 'TRAVELLER',
  ),
  lorry(
    label: 'Lorry',
    description:
        'A truck / lorry for heavier goods and longer commercial hauls. '
        'For drivers experienced with larger load-carrying vehicles.',
    iconAsset: AppAssets.vehicleHatchback,
    apiValue: 'LORRY',
  ),
  bus(
    label: 'Bus',
    description:
        'A staff, school, or route bus that carries many passengers. '
        'For drivers licensed and comfortable with large passenger vehicles.',
    iconAsset: AppAssets.vehicleLuxury,
    apiValue: 'BUS',
  );

  const VehicleType({
    required this.label,
    required this.description,
    required this.iconAsset,
    required this.apiValue,
  });

  final String label;

  /// Plain-language explanation for drivers and API docs.
  final String description;

  final String iconAsset;

  /// Value sent in the `vehicleTypes` request array.
  final String apiValue;

  /// Types shown on the vehicle-details selection UI (first four groups).
  ///
  /// `lorry` / `bus` remain valid API values but are hidden for now.
  static const List<VehicleType> selectableOnboardingTypes = [
    car,
    pickup,
    van,
    traveller,
  ];

  static VehicleType? fromApiValue(String? value) {
    if (value == null) return null;
    final normalized = value.trim().toUpperCase();
    for (final type in values) {
      if (type.apiValue == normalized) return type;
    }
    return null;
  }
}
