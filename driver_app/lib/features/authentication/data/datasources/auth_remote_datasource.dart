import 'dart:convert';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/authentication/data/models/login_result_model.dart';
import 'package:driver_app/features/authentication/data/models/otp_result_model.dart';
import 'package:driver_app/features/authentication/data/models/password_reset_otp_result_model.dart';
import 'package:driver_app/features/authentication/data/models/register_result_model.dart';
import 'package:driver_app/features/authentication/data/models/reset_password_result_model.dart';
import 'package:driver_app/features/authentication/data/models/verify_otp_result_model.dart';
import 'package:http/http.dart' as http;

/// Remote data source for authentication APIs.
abstract class AuthRemoteDataSource {
  /// POST `/driver-auth/register` with name, email, phone, password, otp.
  Future<RegisterResultModel> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  });

  /// POST `/driver-auth/login` with `{ "email", "password" }`.
  Future<LoginResultModel> login({
    required String email,
    required String password,
  });

  /// POST `/driver-auth/logout` with `{ "refreshToken" }`.
  Future<void> logout({required String refreshToken});

  /// POST `/driver-auth/send-otp` with `{ "phone": phone }`.
  Future<OtpResultModel> sendOtp(String phone);

  /// POST `/driver-auth/verify` with `{ "phone": phone, "otp": otp }`.
  Future<VerifyOtpResultModel> verifyOtp({
    required String phone,
    required String otp,
  });

  /// POST `/driver-auth/password-reset-otp` with `{ "phone": phone }`.
  ///
  /// Returns HTTP 200 for any validly shaped phone (registered or not).
  Future<OtpResultModel> sendForgotPasswordOtp(String phone);

  /// POST `/driver-auth/verify-password-reset-otp` with phone + otp.
  ///
  /// Returns a short-lived [PasswordResetOtpResultModel.resetToken].
  Future<PasswordResetOtpResultModel> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  });

  /// POST `/driver-auth/reset-password` with resetToken + newPassword.
  Future<ResetPasswordResultModel> resetPassword({
    required String resetToken,
    required String newPassword,
  });
}

class AuthRemoteDataSourceImpl implements AuthRemoteDataSource {
  AuthRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<RegisterResultModel> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String otp,
  }) async {
    final body = await _postJson(
      path: ApiConstants.register,
      body: {
        'name': name,
        'email': email,
        'phone': phone,
        'password': password,
        'otp': otp,
      },
      fallbackMessage: 'Failed to register driver',
    );
    return RegisterResultModel.fromJson(body);
  }

  @override
  Future<LoginResultModel> login({
    required String email,
    required String password,
  }) async {
    final body = await _postJson(
      path: ApiConstants.login,
      body: {'email': email, 'password': password},
      fallbackMessage: 'Failed to log in',
    );
    return LoginResultModel.fromJson(body);
  }

  @override
  Future<void> logout({required String refreshToken}) async {
    await _postJson(
      path: ApiConstants.logout,
      body: {'refreshToken': refreshToken},
      fallbackMessage: 'Failed to log out',
    );
  }

  @override
  Future<OtpResultModel> sendOtp(String phone) async {
    final body = await _postJson(
      path: ApiConstants.sendOtp,
      body: {'phone': phone},
      fallbackMessage: 'Failed to send OTP',
    );
    return OtpResultModel.fromJson(body);
  }

  @override
  Future<VerifyOtpResultModel> verifyOtp({
    required String phone,
    required String otp,
  }) async {
    final body = await _postJson(
      path: ApiConstants.verifyOtp,
      body: {'phone': phone, 'otp': otp},
      fallbackMessage: 'Failed to verify OTP',
    );
    return VerifyOtpResultModel.fromJson(body);
  }

  @override
  Future<OtpResultModel> sendForgotPasswordOtp(String phone) async {
    final body = await _postJson(
      path: ApiConstants.passwordResetOtp,
      body: {'phone': phone},
      fallbackMessage: 'Failed to send password-reset OTP',
    );
    // HTTP 200 always continues; do not infer whether the phone is registered.
    final parsed = OtpResultModel.fromJson(body);
    return OtpResultModel(
      success: true,
      message: parsed.message.isNotEmpty
          ? parsed.message
          : 'If this phone number is registered, an OTP has been sent',
      timestamp: parsed.timestamp ?? DateTime.now().toUtc(),
    );
  }

  @override
  Future<PasswordResetOtpResultModel> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  }) async {
    final body = await _postJson(
      path: ApiConstants.verifyPasswordResetOtp,
      body: {'phone': phone, 'otp': otp},
      fallbackMessage: 'Failed to verify password-reset OTP',
    );
    final parsed = PasswordResetOtpResultModel.fromJson(body);
    if (parsed.resetToken.isEmpty) {
      throw const ServerException('Password reset token missing from response');
    }
    return parsed;
  }

  @override
  Future<ResetPasswordResultModel> resetPassword({
    required String resetToken,
    required String newPassword,
  }) async {
    final body = await _postJson(
      path: ApiConstants.resetPassword,
      body: {
        'resetToken': resetToken,
        'newPassword': newPassword,
      },
      fallbackMessage: 'Failed to reset password',
    );
    final parsed = ResetPasswordResultModel.fromJson(body);
    return ResetPasswordResultModel(
      success: true,
      message: parsed.message.isNotEmpty
          ? parsed.message
          : 'Password reset successfully. Please log in.',
    );
  }

  Future<Map<String, dynamic>> _postJson({
    required String path,
    required Map<String, dynamic> body,
    required String fallbackMessage,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

    try {
      final response = await _client.post(
        uri,
        headers: const {'Content-Type': 'application/json'},
        body: jsonEncode(body),
      );

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }

      final message = _errorMessage(decoded) ?? fallbackMessage;

      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 403) {
        throw ServerException(
          message.isNotEmpty && message != fallbackMessage
              ? message
              : 'Your account is suspended. Please contact support.',
        );
      }
      if (response.statusCode == 422) {
        throw ServerException(message);
      }

      throw ServerException(message);
    } on ServerException {
      rethrow;
    } on UnauthorizedException {
      rethrow;
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } catch (_) {
      throw const NetworkException();
    }
  }

  /// Reads `error.message` from the standard API error envelope.
  String? _errorMessage(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      final nested = error['message'];
      if (nested is String && nested.trim().isNotEmpty) {
        return nested.trim();
      }
    }
    final topLevel = decoded['message'];
    if (topLevel is String && topLevel.trim().isNotEmpty) {
      return topLevel.trim();
    }
    return null;
  }
}
