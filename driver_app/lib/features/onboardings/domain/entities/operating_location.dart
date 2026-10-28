/// Payload for `PUT /driver-onboarding/profile/location`.
class OperatingLocation {
  const OperatingLocation({
    required this.zone,
    required this.pincode,
    this.locality,
  });

  final String zone;
  final String pincode;
  final String? locality;
}
