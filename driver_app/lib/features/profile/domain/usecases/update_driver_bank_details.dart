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

    final holder = update.accountHolderName?.trim();
    final account = update.accountNumber?.trim();
    final ifsc = update.ifscCode?.trim().toUpperCase();

    return _repository.updateBankDetails(
      BankAccountUpdate(
        accountHolderName: holder != null && holder.isNotEmpty ? holder : null,
        accountNumber: account != null && account.isNotEmpty ? account : null,
        ifscCode: ifsc != null && ifsc.isNotEmpty ? ifsc : null,
      ),
    );
  }

  ValidationFailure? _validate(BankAccountUpdate update) {
    if (!update.hasAnyField) {
      return const ValidationFailure(
        'Update at least one rejected account field before saving.',
      );
    }

    final holder = update.accountHolderName;
    if (holder != null && holder.trim().isEmpty) {
      return const ValidationFailure(
        'Enter the account holder name as shown on your passbook.',
      );
    }

    final account = update.accountNumber;
    if (account != null) {
      final trimmed = account.trim();
      if (trimmed.length < 9 ||
          trimmed.length > 18 ||
          !RegExp(r'^\d+$').hasMatch(trimmed)) {
        return const ValidationFailure(
          'Enter a valid account number (9–18 digits).',
        );
      }
    }

    final ifsc = update.ifscCode;
    if (ifsc != null) {
      final normalized = ifsc.trim().toUpperCase();
      if (!_ifscPattern.hasMatch(normalized)) {
        return const ValidationFailure(
          'Enter a valid IFSC code (for example SBIN0001234).',
        );
      }
    }

    return null;
  }
}
