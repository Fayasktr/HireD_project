import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/data/models/login_result_model.dart';
import 'package:driver_app/features/authentication/data/models/otp_result_model.dart';
import 'package:driver_app/features/authentication/data/models/password_reset_otp_result_model.dart';
import 'package:driver_app/features/authentication/data/models/register_result_model.dart';
import 'package:driver_app/features/authentication/data/models/reset_password_result_model.dart';
import 'package:driver_app/features/authentication/data/models/verify_otp_result_model.dart';

/// Mock [AuthRemoteDataSource] for local testing.
///
/// Kept for offline/dev use. Production screens wire [AuthRemoteDataSourceImpl].
class DummyApiDatasource implements AuthRemoteDataSource {
  static const _conflictEmail = 'test@gmail.com';
  static const _conflictPhone = '+919999999998';
  static const _conflictPhoneMessage =
      'A driver with this phone already exists';
  static const _conflictEmailOrPhoneMessage =
      'A driver with this email or phone already exists';
  static const _validOtp = '123456';
  static const _invalidOtpMessage = 'Invalid or expired phone OTP';

  @override
  Future<RegisterResultModel> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
    String? fcmToken,
    String? platform,
  }) async {
    await Future<void>.delayed(const Duration(seconds: 2));

    if (otp != _validOtp) {
      throw const ServerException(_invalidOtpMessage);
    }

    if (email.trim().toLowerCase() == _conflictEmail) {
      throw const ServerException(_conflictEmailOrPhoneMessage);
    }

    return RegisterResultModel(
      success: true,
      message: 'Driver registration submitted',
      driverId: 'driver-id',
      status: 'PENDING',
      nextStep: 'UPLOAD_DOCUMENTS',
      onboardingToken: 'eyJ.dummy.onboarding.token',
      refreshToken: 'eyJ.dummy.refresh.token',
      timestamp: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LoginResultModel> login({
    required String email,
    required String password,
    String? fcmToken,
    String? platform,
  }) async {
    await Future<void>.delayed(const Duration(seconds: 1));

    if (email.trim().isEmpty || password.length < 8) {
      throw const ServerException('Invalid email or password');
    }

    return LoginResultModel(
      success: true,
      message: 'Driver login successful',
      driverId: 'driver-id',
      phone: '+919999999999',
      status: 'PENDING_ONBOARDING',
      accessToken: 'eyJ.dummy.access.token',
      refreshToken: 'eyJ.dummy.refresh.token',
      onboardingToken: 'eyJ.dummy.onboarding.token',
    );
  }

  @override
  Future<void> logout({required String refreshToken}) async {
    await Future<void>.delayed(const Duration(milliseconds: 400));
    if (refreshToken.isEmpty) {
      throw const ServerException('Refresh token is required');
    }
  }

  @override
  Future<OtpResultModel> sendOtp(String phone) async {
    await Future<void>.delayed(const Duration(seconds: 2));

    if (phone.trim() == _conflictPhone) {
      throw const ServerException(_conflictPhoneMessage);
    }

    return OtpResultModel(
      success: true,
      message: 'OTP sent',
      timestamp: DateTime.now().toUtc(),
    );
  }

  @override
  Future<VerifyOtpResultModel> verifyOtp({
    required String phone,
    required String otp,
  }) async {
    await Future<void>.delayed(const Duration(seconds: 2));

    if (otp == _validOtp) {
      return const VerifyOtpResultModel(
        success: true,
        message: 'OTP verification successful.',
        verified: true,
      );
    }

    return const VerifyOtpResultModel(
      success: false,
      message: _invalidOtpMessage,
      verified: false,
    );
  }

  static const _dummyResetToken = 'eyJ.dummy.password.reset.token';

  @override
  Future<OtpResultModel> sendForgotPasswordOtp(String phone) async {
    await Future<void>.delayed(const Duration(seconds: 1));

    if (phone.trim().length < 7) {
      throw const ServerException('Enter a valid phone number');
    }

    // Same confirmation whether or not the phone is registered.
    return OtpResultModel(
      success: true,
      message: 'If this phone number is registered, an OTP has been sent',
      timestamp: DateTime.now().toUtc(),
    );
  }

  @override
  Future<PasswordResetOtpResultModel> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  }) async {
    await Future<void>.delayed(const Duration(seconds: 1));

    if (phone.trim().length < 7) {
      throw const ServerException('Enter a valid phone number');
    }

    if (!RegExp(r'^\d{6}$').hasMatch(otp)) {
      throw const ServerException('OTP must be exactly 6 digits');
    }

    if (otp != _validOtp) {
      throw const UnauthorizedException(_invalidOtpMessage);
    }

    return const PasswordResetOtpResultModel(
      success: true,
      message: 'Password reset OTP verified',
      resetToken: _dummyResetToken,
    );
  }

  @override
  Future<ResetPasswordResultModel> resetPassword({
    required String resetToken,
    required String newPassword,
  }) async {
    await Future<void>.delayed(const Duration(seconds: 1));

    if (resetToken.trim().isEmpty || resetToken != _dummyResetToken) {
      throw const UnauthorizedException(
        'Invalid or expired password reset token',
      );
    }

    if (newPassword.length < 8) {
      throw const ServerException('Password must be at least 8 characters');
    }

    return const ResetPasswordResultModel(
      success: true,
      message: 'Password reset successfully. Please log in.',
    );
  }
}
