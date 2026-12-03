import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';

class DriverResidentialAddressModel {
  const DriverResidentialAddressModel({required this.entity});

  final DriverResidentialAddress entity;

  factory DriverResidentialAddressModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'] as Map<String, dynamic>? ?? json;
    final permanentJson =
        data['permanent'] as Map<String, dynamic>? ?? const {};
    final currentJson = data['current'] as Map<String, dynamic>? ?? permanentJson;
    final updatedAtRaw = data['updatedAt'] as String?;

    return DriverResidentialAddressModel(
      entity: DriverResidentialAddress(
        sameAsPermanent: data['sameAsPermanent'] as bool? ?? false,
        permanent: _fieldsFromJson(permanentJson),
        current: _fieldsFromJson(currentJson),
        updatedAt: updatedAtRaw == null || updatedAtRaw.isEmpty
            ? null
            : DateTime.tryParse(updatedAtRaw),
      ),
    );
  }

  static ResidentialAddressFields _fieldsFromJson(Map<String, dynamic> json) {
    return ResidentialAddressFields(
      houseName: json['houseName'] as String? ?? '',
      addressLine: json['addressLine'] as String? ?? '',
      district: json['district'] as String? ?? '',
      state: json['state'] as String? ?? '',
      pinCode: json['pinCode'] as String? ?? '',
    );
  }
}
