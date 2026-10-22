/// Payout bank account from `GET /driver/me/bank`.
///
/// The API never returns the full account number or a raw S3 object key.
class DriverBankDetails {
  const DriverBankDetails({
    required this.accountHolderName,
    required this.accountNumberMasked,
    required this.ifscCode,
    this.passbookImageUrl,
  });

  final String accountHolderName;

  /// Display-masked account number (e.g. `XXXXXXXX9012`).
  final String accountNumberMasked;

  final String ifscCode;

  /// Short-lived signed private URL for the passbook photo, when available.
  final String? passbookImageUrl;
}
