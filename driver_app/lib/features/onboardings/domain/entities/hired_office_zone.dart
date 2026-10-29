/// HireD office city a driver can choose as preferred operating location.
class HiredOfficeZone {
  const HiredOfficeZone({
    required this.id,
    required this.name,
    required this.pincode,
  });

  final String id;
  final String name;

  /// Default pincode for the office city — used when saving the existing
  /// onboarding location API (`zone` + `pincode`) without a separate pincode field.
  final String pincode;

  factory HiredOfficeZone.fromJson(Map<String, dynamic> json) {
    return HiredOfficeZone(
      id: (json['id'] as String? ?? '').trim(),
      name: (json['name'] as String? ?? '').trim(),
      pincode: (json['pincode'] as String? ?? '').trim(),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is HiredOfficeZone &&
          other.id == id &&
          other.name == name &&
          other.pincode == pincode;

  @override
  int get hashCode => Object.hash(id, name, pincode);
}
