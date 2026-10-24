import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';

/// Parses `GET /driver/me/bank`.
class DriverBankDetailsModel {
  const DriverBankDetailsModel({
    required this.accountHolderName,
    required this.accountNumberMasked,
    required this.ifscCode,
    this.passbookImageUrl,
  });

  final String accountHolderName;
  final String accountNumberMasked;
  final String ifscCode;
  final String? passbookImageUrl;

  factory DriverBankDetailsModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    return DriverBankDetailsModel(
      accountHolderName: data['accountHolderName'] as String? ?? '',
      accountNumberMasked: data['accountNumberMasked'] as String? ?? '',
      ifscCode: data['ifscCode'] as String? ?? '',
      passbookImageUrl: data['passbookImageUrl'] as String?,
    );
  }

  DriverBankDetails toEntity() {
    return DriverBankDetails(
      accountHolderName: accountHolderName,
      accountNumberMasked: accountNumberMasked,
      ifscCode: ifscCode,
      passbookImageUrl: passbookImageUrl,
    );
  }

  static Map<String, dynamic> _payload(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is Map<String, dynamic>) return data;
    return json;
  }
}
