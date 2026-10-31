import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';

/// Payout bank account from `GET /driver/me/bank`.
///
/// The API never returns the full account number or a raw S3 object key.
class DriverBankDetails {
  const DriverBankDetails({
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

  /// Display-masked account number (e.g. `XXXXXXXX9012`).
  final String accountNumberMasked;

  final String ifscCode;

  /// Short-lived signed private URL for the passbook photo, when available.
  final String? passbookImageUrl;

  final BankVerificationStatus verificationStatus;

  final List<BankRejectedField> rejectedFields;

  /// Optional overall note when verification was rejected.
  final String? rejectionReason;

  /// Per-field rejection notes keyed by [BankRejectedField].
  final Map<BankRejectedField, String> fieldRejectionReasons;

  /// Optional passbook document status when provided by the backend.
  final String? passbookStatus;

  /// True if the overall bank payout verification status is rejected.
  bool get isBankRejected =>
      verificationStatus == BankVerificationStatus.rejected;

  /// True if the passbook document or photo is rejected.
  bool get isPassbookRejected =>
      isFieldRejected(BankRejectedField.passbook) ||
      (passbookStatus?.toUpperCase() == 'REJECTED');

  /// Update CTA: only true if the status of the bank details or passbook
  /// document is rejected, or any individual field is rejected.
  bool get canUpdate =>
      isBankRejected || isPassbookRejected || rejectedFields.isNotEmpty;

  bool isFieldRejected(BankRejectedField field) =>
      rejectedFields.contains(field);

  String? reasonFor(BankRejectedField field) {
    final specific = fieldRejectionReasons[field]?.trim();
    if (specific != null && specific.isNotEmpty) return specific;
    return null;
  }
}
