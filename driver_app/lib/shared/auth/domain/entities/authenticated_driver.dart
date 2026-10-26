/// Current driver profile from `GET /driver-auth/me` (or login seed).
class AuthenticatedDriver {
  const AuthenticatedDriver({
    required this.id,
    required this.status,
    this.driverCode,
    this.fullName,
    this.email,
    this.phone,
    this.district,
    this.pincode,
    this.locality,
    this.vehicleType,
    this.vehicleNumber,
    this.vehicleModel,
    this.profileImageUrl,
  });

  final String id;
  final String status;
  final String? driverCode;
  final String? fullName;
  final String? email;
  final String? phone;
  final String? district;
  final String? pincode;
  final String? locality;
  final String? vehicleType;
  final String? vehicleNumber;
  final String? vehicleModel;
  final String? profileImageUrl;

  String get displayName {
    final value = fullName?.trim();
    if (value == null || value.isEmpty) return 'Driver';
    return value;
  }

  String get displayId {
    final code = driverCode?.trim();
    if (code != null && code.isNotEmpty) return code;
    if (id.isNotEmpty) return id;
    return '—';
  }

  bool get isActive {
    final value = status.toUpperCase();
    return value == 'ACTIVE' || value == 'APPROVED';
  }

  bool get isPendingReview => status.toUpperCase() == 'PENDING_REVIEW';

  bool get isPendingOnboarding =>
      status.toUpperCase() == 'PENDING_ONBOARDING' ||
      status.toUpperCase() == 'PENDING';

  bool get isSuspended => status.toUpperCase() == 'SUSPENDED';

  AuthenticatedDriver copyWith({
    String? id,
    String? status,
    String? driverCode,
    String? fullName,
    String? email,
    String? phone,
    String? district,
    String? pincode,
    String? locality,
    String? vehicleType,
    String? vehicleNumber,
    String? vehicleModel,
    String? profileImageUrl,
  }) {
    return AuthenticatedDriver(
      id: id ?? this.id,
      status: status ?? this.status,
      driverCode: driverCode ?? this.driverCode,
      fullName: fullName ?? this.fullName,
      email: email ?? this.email,
      phone: phone ?? this.phone,
      district: district ?? this.district,
      pincode: pincode ?? this.pincode,
      locality: locality ?? this.locality,
      vehicleType: vehicleType ?? this.vehicleType,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      vehicleModel: vehicleModel ?? this.vehicleModel,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
    );
  }
}
