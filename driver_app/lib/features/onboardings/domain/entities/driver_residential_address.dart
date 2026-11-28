/// One permanent or current residential address block.
class ResidentialAddressFields {
  const ResidentialAddressFields({
    required this.houseName,
    required this.addressLine,
    required this.district,
    required this.state,
    required this.pinCode,
  });

  final String houseName;
  final String addressLine;
  final String district;
  final String state;
  final String pinCode;

  Map<String, dynamic> toJson() => {
        'houseName': houseName.trim(),
        'addressLine': addressLine.trim(),
        'district': district.trim(),
        'state': state.trim(),
        'pinCode': pinCode.trim(),
      };
}

/// Envelope for onboarding / active-driver address APIs.
class DriverResidentialAddress {
  const DriverResidentialAddress({
    required this.sameAsPermanent,
    required this.permanent,
    required this.current,
    this.updatedAt,
  });

  final bool sameAsPermanent;
  final ResidentialAddressFields permanent;
  final ResidentialAddressFields current;
  final DateTime? updatedAt;

  Map<String, dynamic> toUpsertJson() {
    final body = <String, dynamic>{
      'sameAsPermanent': sameAsPermanent,
      'permanent': permanent.toJson(),
    };
    if (!sameAsPermanent) {
      body['current'] = current.toJson();
    }
    return body;
  }
}
