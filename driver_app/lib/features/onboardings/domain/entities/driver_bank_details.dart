import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';

/// Payload for saving the driver's payout bank account during onboarding.
class DriverBankDetails {
  const DriverBankDetails({
    required this.accountHolderName,
    required this.accountNumber,
    required this.ifscCode,
    required this.passbookImage,
  });

  final String accountHolderName;
  final String accountNumber;
  final String ifscCode;
  final PickedDocumentImage passbookImage;
}

/// Bank account returned by `GET /driver/me/bank` for the profile screen.
class DriverBankAccount {
  const DriverBankAccount({
    required this.accountHolderName,
    required this.accountNumberMasked,
    required this.ifscCode,
    this.passbookImageUrl,
  });

  final String accountHolderName;

  /// Masked account number suitable for display (e.g. `XXXXXX1234`).
  final String accountNumberMasked;

  final String ifscCode;

  /// Signed URL of the uploaded passbook photo, when available.
  final String? passbookImageUrl;
}
