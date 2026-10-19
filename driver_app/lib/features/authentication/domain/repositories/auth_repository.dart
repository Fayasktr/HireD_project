import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/entities/register_result.dart';
import 'package:driver_app/features/authentication/domain/entities/reset_password_result.dart';
import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for authentication-related operations.
abstract class AuthRepository {
  /// Registers a driver after OTP entry (OTP included in the request).
  Future<Either<Failure, RegisterResult>> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  });

  /// Email/password login for a registered driver.
  Future<Either<Failure, LoginResult>> login({
    required String email,
    required String password,
  });

  /// Invalidates the server session for [refreshToken].
  Future<Either<Failure, Unit>> logout({required String refreshToken});

  /// Sends an OTP to [phone] in international format (e.g. `+919999999999`).
  Future<Either<Failure, OtpResult>> sendOtp(String phone);

  /// Verifies [otp] for [phone] in international format.
  Future<Either<Failure, VerifyOtpResult>> verifyOtp({
    required String phone,
    required String otp,
  });

  /// Sends a forgot-password OTP to [phone] in international format.
  Future<Either<Failure, OtpResult>> sendForgotPasswordOtp(String phone);

  /// Verifies a forgot-password [otp] for [phone].
  Future<Either<Failure, VerifyOtpResult>> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  });

  /// Resets password after a verified forgot-password OTP.
  Future<Either<Failure, ResetPasswordResult>> resetPassword({
    required String phone,
    required String otp,
    required String newPassword,
  });
}
