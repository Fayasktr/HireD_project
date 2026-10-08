import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';

/// Contract for authentication-related operations.
abstract class AuthRepository {
  /// Sends an OTP to [phone] in international format (e.g. `+919999999999`).
  Future<({Failure? failure, OtpResult? result})> sendOtp(String phone);

  /// Verifies [otp] for [phone] in international format.
  Future<({Failure? failure, VerifyOtpResult? result})> verifyOtp({
    required String phone,
    required String otp,
  });
}
