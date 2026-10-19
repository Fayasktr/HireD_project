import 'dart:convert';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/authentication/data/models/login_result_model.dart';
import 'package:driver_app/features/authentication/data/models/otp_result_model.dart';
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

  /// Sends a forgot-password OTP to [phone].
  Future<OtpResultModel> sendForgotPasswordOtp(String phone);

  /// Verifies a forgot-password OTP for [phone].
  Future<VerifyOtpResultModel> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  });

  /// Resets password after a verified forgot-password OTP.
  Future<ResetPasswordResultModel> resetPassword({
    required String phone,
    required String otp,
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
  Future<OtpResultModel> sendForgotPasswordOtp(String phone) {
    throw UnimplementedError(
      'Forgot-password send OTP is not wired to a real endpoint yet',
    );
  }

  @override
  Future<VerifyOtpResultModel> verifyForgotPasswordOtp({
    required String phone,
    required String otp,
  }) {
    throw UnimplementedError(
      'Forgot-password verify OTP is not wired to a real endpoint yet',
    );
  }

  @override
  Future<ResetPasswordResultModel> resetPassword({
    required String phone,
    required String otp,
    required String newPassword,
  }) {
    throw UnimplementedError(
      'Reset password is not wired to a real endpoint yet',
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

      throw ServerException(
        decoded['message'] as String? ?? fallbackMessage,
      );
    } on ServerException {
      rethrow;
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } catch (_) {
      throw const NetworkException();
    }
  }
}
