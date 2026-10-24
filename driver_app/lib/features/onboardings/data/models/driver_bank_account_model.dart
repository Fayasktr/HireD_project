import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';

/// Parses `GET /driver/me/bank` for the profile screen.
class DriverBankAccountModel {
  const DriverBankAccountModel({
    required this.accountHolderName,
    required this.accountNumberMasked,
    required this.ifscCode,
    this.passbookImageUrl,
  });

  final String accountHolderName;
  final String accountNumberMasked;
  final String ifscCode;
  final String? passbookImageUrl;

  factory DriverBankAccountModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    return DriverBankAccountModel(
      accountHolderName: data['accountHolderName'] as String? ?? '',
      accountNumberMasked: data['accountNumberMasked'] as String? ??
          data['accountNumber'] as String? ??
          '',
      ifscCode: data['ifscCode'] as String? ?? '',
      passbookImageUrl: data['passbookImageUrl'] as String?,
    );
  }

  DriverBankAccount toEntity() {
    return DriverBankAccount(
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
