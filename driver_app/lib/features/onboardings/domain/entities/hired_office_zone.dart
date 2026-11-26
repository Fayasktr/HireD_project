/// HireD operating region a driver can choose as preferred location.
class HiredOfficeZone {
  const HiredOfficeZone({
    required this.id,
    required this.name,
    this.pincode = '',
    this.code = '',
  });

  final String id;
  final String name;

  /// Optional; regions API does not return pincode. Kept for older mocks /
  /// clients that still send pincode on location save.
  final String pincode;

  /// Region code from `GET /regions` (e.g. `EKM`).
  final String code;

  factory HiredOfficeZone.fromJson(Map<String, dynamic> json) {
    return HiredOfficeZone(
      id: (json['id'] as String? ?? '').trim(),
      name: (json['name'] as String? ?? '').trim(),
      pincode: (json['pincode'] as String? ?? '').trim(),
      code: (json['code'] as String? ?? '').trim(),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is HiredOfficeZone &&
          other.id == id &&
          other.name == name &&
          other.pincode == pincode &&
          other.code == code;

  @override
  int get hashCode => Object.hash(id, name, pincode, code);
}
