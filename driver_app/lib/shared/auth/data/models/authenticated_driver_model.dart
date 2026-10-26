import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';

class AuthenticatedDriverModel extends AuthenticatedDriver {
  const AuthenticatedDriverModel({
    required super.id,
    required super.status,
    super.driverCode,
    super.fullName,
    super.email,
    super.phone,
    super.district,
    super.pincode,
    super.locality,
    super.vehicleType,
    super.vehicleNumber,
    super.vehicleModel,
    super.profileImageUrl,
  });

  factory AuthenticatedDriverModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : json;

    return AuthenticatedDriverModel(
      id: map['id'] as String? ?? map['driverId'] as String? ?? '',
      driverCode: map['driverCode'] as String?,
      fullName: map['fullName'] as String? ?? map['name'] as String?,
      email: map['email'] as String?,
      phone: map['phone'] as String?,
      status: map['status'] as String? ?? '',
      district: map['district'] as String?,
      pincode: map['pincode'] as String?,
      locality: map['locality'] as String?,
      vehicleType: map['vehicleType'] as String?,
      vehicleNumber: map['vehicleNumber'] as String?,
      vehicleModel: map['vehicleModel'] as String?,
      profileImageUrl: map['profileImageUrl'] as String?,
    );
  }

  factory AuthenticatedDriverModel.fromLoginSummary({
    required String id,
    required String phone,
    required String status,
  }) {
    return AuthenticatedDriverModel(
      id: id,
      phone: phone,
      status: status,
    );
  }
}
