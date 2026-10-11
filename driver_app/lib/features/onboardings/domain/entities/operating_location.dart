/// Payload for `PUT /driver-onboarding/profile/location`.
class OperatingLocation {
  const OperatingLocation({
    required this.district,
    required this.pincode,
    this.locality,
  });

  final String district;
  final String pincode;
  final String? locality;
}
