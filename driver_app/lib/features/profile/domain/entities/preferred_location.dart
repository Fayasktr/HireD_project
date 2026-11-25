/// Preferred operating location from `GET /driver/me/vehicle`.
///
/// Every field may be null until saved during onboarding.
class PreferredLocation {
  const PreferredLocation({
    this.zone,
    this.regionId,
    this.regionIds = const [],
    this.pincode,
    this.locality,
  });

  final String? zone;

  /// Primary FK to `regions.id` (`drivers.region_id`).
  final String? regionId;

  /// Interested region UUIDs from `driver_regions` (FR-302).
  final List<String> regionIds;

  final String? pincode;
  final String? locality;
}
