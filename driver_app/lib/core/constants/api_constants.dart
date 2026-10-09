import 'package:flutter_dotenv/flutter_dotenv.dart';

/// API endpoint paths for the HireD driver backend.
///
/// Base URL comes from `.env` (`API_BASE_URL`) — see `.env.example`.
class ApiConstants {
  ApiConstants._();

  static String get baseUrl => dotenv.env['API_BASE_URL'] ?? '';

  static const String sendOtp = '/driver-auth/send-otp';
  static const String verifyOtp = '/driver-auth/verify';
  static const String register = '/driver-auth/register';
}
