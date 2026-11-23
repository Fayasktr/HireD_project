import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';

/// Personal information from `GET /driver/me/personal-info`.
class DriverPersonalInfo {
  const DriverPersonalInfo({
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
}
