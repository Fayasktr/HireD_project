/// Payload for `PUT /driver-onboarding/profile/location`.
class OperatingLocation {
  const OperatingLocation({
    required this.zone,
    this.pincode = '',
    this.locality,
    this.regionId,
    this.regionIds = const [],
  });

  final String zone;

  /// Optional; backend no longer persists pincode.
  final String pincode;
  final String? locality;

  /// Primary region UUID (`drivers.region_id`) — first of [regionIds].
  final String? regionId;

  /// Interested region UUIDs (FR-302). Synced to `driver_regions`.
  final List<String> regionIds;
}
