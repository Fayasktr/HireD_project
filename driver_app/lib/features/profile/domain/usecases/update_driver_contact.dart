import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Signed-in phone / email update OTP flow under `/driver/me/*`.
class UpdateDriverContact {
  const UpdateDriverContact(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> sendEmailOtp(
    String email, {
    String? currentEmail,
    bool allowUnchanged = false,
  }) {
    final trimmed = email.trim();
    final error = Validator.validateEmail(trimmed);
    if (error != null) return Future.value(Left(ValidationFailure(error)));
    final current = currentEmail?.trim().toLowerCase();
    if (!allowUnchanged &&
        current != null &&
        current.isNotEmpty &&
        current == trimmed.toLowerCase()) {
      return Future.value(
        const Left(
          ValidationFailure('Enter a different email to update.'),
        ),
      );
    }
    return _repository.sendEmailUpdateOtp(trimmed);
  }

  Future<Either<Failure, Unit>> verifyEmailOtp({
    required String email,
    required String otp,
  }) {
    final trimmed = email.trim();
    final error = Validator.validateEmail(trimmed);
    if (error != null) return Future.value(Left(ValidationFailure(error)));
    if (otp.trim().length != 6) {
      return Future.value(
        const Left(ValidationFailure('Enter the 6-digit OTP')),
      );
    }
    return _repository.verifyEmailUpdateOtp(email: trimmed, otp: otp.trim());
  }

  Future<Either<Failure, Unit>> sendPhoneOtp(
    String internationalPhone, {
    String? currentPhone,
  }) {
    final phone = internationalPhone.trim();
    if (!RegExp(r'^\+91[6-9]\d{9}$').hasMatch(phone)) {
      return Future.value(
        const Left(ValidationFailure('Enter a valid Indian mobile number')),
      );
    }
    final current = _normalizePhone(currentPhone);
    if (current != null && current == phone) {
      return Future.value(
        const Left(
          ValidationFailure('Enter a different phone number to update.'),
        ),
      );
    }
    return _repository.sendPhoneUpdateOtp(phone);
  }

  static String? _normalizePhone(String? value) {
    if (value == null) return null;
    final digits = value.replaceAll(RegExp(r'\D'), '');
    if (digits.length < 10) return null;
    return '+91${digits.substring(digits.length - 10)}';
  }

  Future<Either<Failure, Unit>> verifyPhoneOtp({
    required String internationalPhone,
    required String otp,
  }) {
    final phone = internationalPhone.trim();
    if (!RegExp(r'^\+91[6-9]\d{9}$').hasMatch(phone)) {
      return Future.value(
        const Left(ValidationFailure('Enter a valid Indian mobile number')),
      );
    }
    if (otp.trim().length != 6) {
      return Future.value(
        const Left(ValidationFailure('Enter the 6-digit OTP')),
      );
    }
    return _repository.verifyPhoneUpdateOtp(phone: phone, otp: otp.trim());
  }
}
