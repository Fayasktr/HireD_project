import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_image_rules.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Validates and persists bank / passbook details for payout settlement.
class SaveBankDetailsUseCase {
  const SaveBankDetailsUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  static final RegExp _ifscPattern = RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$');

  Future<Either<Failure, Unit>> call(DriverBankDetails details) {
    final failure = _validate(details);
    if (failure != null) {
      return Future.value(Left(failure));
    }

    return _repository.saveBankDetails(
      DriverBankDetails(
        accountHolderName: details.accountHolderName.trim(),
        accountNumber: details.accountNumber.trim(),
        ifscCode: details.ifscCode.trim().toUpperCase(),
        passbookImage: details.passbookImage,
      ),
    );
  }

  ValidationFailure? _validate(DriverBankDetails details) {
    final holder = details.accountHolderName.trim();
    if (holder.isEmpty) {
      return const ValidationFailure(
        'Enter the account holder name as shown on your passbook.',
      );
    }

    final account = details.accountNumber.trim();
    if (account.length < 9 ||
        account.length > 18 ||
        !RegExp(r'^\d+$').hasMatch(account)) {
      return const ValidationFailure(
        'Enter a valid account number (9–18 digits).',
      );
    }

    final ifsc = details.ifscCode.trim().toUpperCase();
    if (!_ifscPattern.hasMatch(ifsc)) {
      return const ValidationFailure(
        'Enter a valid IFSC code (for example SBIN0001234).',
      );
    }

    final image = details.passbookImage;
    if (!DocumentImageRules.allowedExtensions.contains(image.extension) ||
        image.sizeInBytes > DocumentImageRules.maxSizeInBytes ||
        image.path.trim().isEmpty) {
      return const ValidationFailure(
        'Please choose a clear JPG or PNG passbook photo (max 10 MB).',
      );
    }

    return null;
  }
}
