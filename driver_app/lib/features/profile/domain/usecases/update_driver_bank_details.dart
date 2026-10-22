import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Validates and saves payout account fields via `PUT /driver/me/bank`.
class UpdateDriverBankDetails {
  const UpdateDriverBankDetails(this._repository);

  final DriverProfileRepository _repository;

  static final RegExp _ifscPattern = RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$');

  Future<Either<Failure, DriverBankDetails>> call(BankAccountUpdate update) {
    final failure = _validate(update);
    if (failure != null) {
      return Future.value(Left(failure));
    }

    return _repository.updateBankDetails(
      BankAccountUpdate(
        accountHolderName: update.accountHolderName.trim(),
        accountNumber: update.accountNumber.trim(),
        ifscCode: update.ifscCode.trim().toUpperCase(),
      ),
    );
  }

  ValidationFailure? _validate(BankAccountUpdate update) {
    if (update.accountHolderName.trim().isEmpty) {
      return const ValidationFailure(
        'Enter the account holder name as shown on your passbook.',
      );
    }

    final account = update.accountNumber.trim();
    if (account.length < 9 ||
        account.length > 18 ||
        !RegExp(r'^\d+$').hasMatch(account)) {
      return const ValidationFailure(
        'Enter a valid account number (9–18 digits).',
      );
    }

    final ifsc = update.ifscCode.trim().toUpperCase();
    if (!_ifscPattern.hasMatch(ifsc)) {
      return const ValidationFailure(
        'Enter a valid IFSC code (for example SBIN0001234).',
      );
    }

    return null;
  }
}
