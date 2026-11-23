import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';

class DriverPersonalInfoModel {
  const DriverPersonalInfoModel({
    required this.id,
    required this.driverCode,
    required this.fullName,
    required this.phone,
    required this.status,
    required this.createdAt,
    required this.updatedAt,
    this.email,
    this.emailVerified = false,
    this.driverType = DriverType.commission,
  });

  final String id;
  final String driverCode;
  final String fullName;
  final String? email;
  final bool emailVerified;
  final String phone;
  final DriverAccountStatus status;
  final DriverType driverType;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory DriverPersonalInfoModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    return DriverPersonalInfoModel(
      id: data['id'] as String? ?? '',
      driverCode: data['driverCode'] as String? ?? '',
      fullName: data['fullName'] as String? ?? '',
      email: data['email'] as String?,
      emailVerified: data['emailVerified'] as bool? ?? false,
      phone: data['phone'] as String? ?? '',
      status: DriverAccountStatus.fromApi(data['status'] as String?),
      driverType: DriverType.fromApi(data['driverType']),
      createdAt: _parseDate(data['createdAt']) ?? DateTime.fromMillisecondsSinceEpoch(0),
      updatedAt: _parseDate(data['updatedAt']) ?? DateTime.fromMillisecondsSinceEpoch(0),
    );
  }

  DriverPersonalInfo toEntity() {
    return DriverPersonalInfo(
      id: id,
      driverCode: driverCode,
      fullName: fullName,
      email: email,
      emailVerified: emailVerified,
      phone: phone,
      status: status,
      driverType: driverType,
      createdAt: createdAt,
      updatedAt: updatedAt,
    );
  }

  static Map<String, dynamic> _payload(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is Map<String, dynamic>) return data;
    return json;
  }

  static DateTime? _parseDate(Object? raw) {
    if (raw is! String || raw.isEmpty) return null;
    return DateTime.tryParse(raw);
  }
}
