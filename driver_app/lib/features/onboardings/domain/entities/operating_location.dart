/// Payload for `PUT /driver-onboarding/profile/location`.
class OperatingLocation {
  const OperatingLocation({
    required this.zone,
    this.pincode = '',
    this.locality,
    this.regionId,
  });

  final String zone;

  /// Optional; backend no longer persists pincode.
  final String pincode;
  final String? locality;

  /// UUID from `GET /regions` — sets `drivers.region_id` when provided.
  final String? regionId;
}
