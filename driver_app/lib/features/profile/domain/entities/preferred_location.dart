/// Preferred operating location from `GET /driver/me/vehicle`.
///
/// Every field may be null until saved during onboarding.
class PreferredLocation {
  const PreferredLocation({
    this.zone,
    this.pincode,
    this.locality,
  });

  final String? zone;
  final String? pincode;
  final String? locality;
}
