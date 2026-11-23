/// Preferred operating location from `GET /driver/me/vehicle`.
///
/// Every field may be null until saved during onboarding.
class PreferredLocation {
  const PreferredLocation({
    this.zone,
    this.regionId,
    this.pincode,
    this.locality,
  });

  final String? zone;

  /// FK to `regions.id` when the driver selected an operating region.
  final String? regionId;

  final String? pincode;
  final String? locality;
}
