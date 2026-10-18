/// Preferred operating location from `GET /driver/me/vehicle`.
///
/// Every field may be null until saved during onboarding.
class PreferredLocation {
  const PreferredLocation({
    this.district,
    this.pincode,
    this.locality,
  });

  final String? district;
  final String? pincode;
  final String? locality;
}
