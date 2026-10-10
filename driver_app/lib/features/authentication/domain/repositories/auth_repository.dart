import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';
import 'package:driver_app/features/authentication/domain/entities/register_result.dart';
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

  /// Sends an OTP and checks that [email] / [phone] are not already registered.
  Future<Either<Failure, OtpResult>> sendOtp({
    required String email,
    required String phone,
  });

  /// Verifies [otp] for [phone] in international format.
  Future<Either<Failure, VerifyOtpResult>> verifyOtp({
    required String phone,
    required String otp,
  });
}
