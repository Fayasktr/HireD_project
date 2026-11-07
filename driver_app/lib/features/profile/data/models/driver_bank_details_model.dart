import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';

/// Parses `GET /driver/me/bank` (null-safe for older payloads).
class DriverBankDetailsModel {
  const DriverBankDetailsModel({
    required this.accountHolderName,
    required this.accountNumberMasked,
    required this.ifscCode,
    this.passbookImageUrl,
    this.verificationStatus = BankVerificationStatus.unknown,
    this.rejectedFields = const [],
    this.rejectionReason,
    this.fieldRejectionReasons = const {},
    this.passbookStatus,
  });

  final String accountHolderName;
  final String accountNumberMasked;
  final String ifscCode;
  final String? passbookImageUrl;
  final BankVerificationStatus verificationStatus;
  final List<BankRejectedField> rejectedFields;
  final String? rejectionReason;
  final Map<BankRejectedField, String> fieldRejectionReasons;
  final String? passbookStatus;

  factory DriverBankDetailsModel.fromJson(Map<String, dynamic> json) {
    final data = _payload(json);
    return DriverBankDetailsModel(
      accountHolderName: data['accountHolderName'] as String? ?? '',
      accountNumberMasked: data['accountNumberMasked'] as String? ?? '',
      ifscCode: data['ifscCode'] as String? ?? '',
      passbookImageUrl: data['passbookImageUrl'] as String?,
      verificationStatus: BankVerificationStatus.fromApi(
        data['verificationStatus'] as String?,
      ),
      rejectedFields: _parseRejectedFields(data['rejectedFields']),
      rejectionReason: data['rejectionReason'] as String?,
      fieldRejectionReasons: _parseFieldReasons(data['fieldRejectionReasons']),
      passbookStatus: (data['passbookStatus'] ?? data['passbookDocumentStatus'])
          as String?,
    );
  }

  DriverBankDetails toEntity() {
    return DriverBankDetails(
      accountHolderName: accountHolderName,
      accountNumberMasked: accountNumberMasked,
      ifscCode: ifscCode,
      passbookImageUrl: passbookImageUrl,
      verificationStatus: verificationStatus,
      rejectedFields: rejectedFields,
      rejectionReason: rejectionReason,
      fieldRejectionReasons: fieldRejectionReasons,
      passbookStatus: passbookStatus,
    );
  }

  static Map<String, dynamic> _payload(Map<String, dynamic> json) {
    final data = json['data'];
    if (data is Map<String, dynamic>) return data;
    return json;
  }

  static List<BankRejectedField> _parseRejectedFields(Object? raw) {
    if (raw is! List) return const [];
    final fields = <BankRejectedField>[];
    for (final item in raw) {
      final field = BankRejectedField.fromApi(item?.toString());
      if (field != null && !fields.contains(field)) {
        fields.add(field);
      }
    }
    return fields;
  }

  static Map<BankRejectedField, String> _parseFieldReasons(Object? raw) {
    if (raw is! Map) return const {};
    final reasons = <BankRejectedField, String>{};
    raw.forEach((key, value) {
      final field = BankRejectedField.fromApi(key?.toString());
      final reason = value?.toString().trim();
      if (field != null && reason != null && reason.isNotEmpty) {
        reasons[field] = reason;
      }
    });
    return reasons;
  }
}
