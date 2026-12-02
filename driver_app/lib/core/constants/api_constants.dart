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
  static const String login = '/driver-auth/login';
  static const String logout = '/driver-auth/logout';
  static const String refresh = '/driver-auth/refresh';

  /// `POST /driver-auth/password-reset-otp` — request forgot-password SMS OTP.
  static const String passwordResetOtp = '/driver-auth/password-reset-otp';

  /// `POST /driver-auth/verify-password-reset-otp` — verify OTP, return resetToken.
  static const String verifyPasswordResetOtp =
      '/driver-auth/verify-password-reset-otp';

  /// `POST /driver-auth/reset-password` — set new password with resetToken.
  static const String resetPassword = '/driver-auth/reset-password';

  /// `GET /driver-auth/me` — current driver profile (access token).
  static const String me = '/driver-auth/me';

  static const String driverOnboarding = '/driver-onboarding';

  /// Vehicle capabilities under `/driver-onboarding/profile/vehicle`.
  ///
  /// - `PUT` — save full capability set (implemented)
  /// - `GET` — read capabilities for prefill (documented, not wired yet)
  /// - `PATCH` — partial update (documented, not wired yet)
  ///
  /// See `lib/features/onboardings/vehicle_capabilities_api_doc.md`.
  static const String onboardingVehicle = '$driverOnboarding/profile/vehicle';

  /// `PUT /driver-onboarding/profile/location`
  static const String onboardingLocation = '$driverOnboarding/profile/location';

  /// Residential KYC address during onboarding (`GET` / `PUT`).
  static const String onboardingAddress = '$driverOnboarding/profile/address';

  /// Operating zone + vehicle capabilities during onboarding (`GET` / `PUT` / `PATCH`).
  static const String onboardingOperationalDetails =
      '$driverOnboarding/profile/operational-details';

  /// `GET /regions` — public active operating regions (no auth).
  static const String regions = '/regions';

  /// `PUT /driver-onboarding/profile/bank`
  static const String onboardingBank = '$driverOnboarding/profile/bank';

  /// `POST /driver-onboarding/profile/bank/passbook/upload-url`
  static const String onboardingBankPassbookUploadUrl =
      '$onboardingBank/passbook/upload-url';

  /// `POST /driver-onboarding/profile/bank/passbook/complete`
  static const String onboardingBankPassbookComplete =
      '$onboardingBank/passbook/complete';

  /// `POST /driver-onboarding/documents/{type}/upload-url`
  static String documentUploadUrl(String documentType) =>
      '$driverOnboarding/documents/$documentType/upload-url';

  /// `POST /driver-onboarding/documents/{type}/complete`
  static String documentComplete(String documentType) =>
      '$driverOnboarding/documents/$documentType/complete';

  /// `GET /driver-onboarding/status`
  static const String onboardingStatus = '$driverOnboarding/status';

  /// `POST /driver-onboarding/submit`
  static const String onboardingSubmit = '$driverOnboarding/submit';

  /// `GET /drivers/me/trips/history`
  static const String tripHistory = '/drivers/me/trips/history';

  /// `GET /drivers/me/trips/{id}/history-details`
  static String tripHistoryDetails(String tripId) =>
      '/drivers/me/trips/$tripId/history-details';

  /// Profile read APIs under `/driver/me/*` (signed-in driver only).
  static const String driverMe = '/driver/me';

  /// `GET /driver/me/personal-info`
  static const String driverPersonalInfo = '$driverMe/personal-info';

  /// `GET /driver/me/vehicle`
  static const String driverVehicle = '$driverMe/vehicle';

  /// Service location for ACTIVE drivers.
  ///
  /// - `GET` — `{ zone, regionId }`
  /// - `PUT` — update `zone` + optional `regionId`
  static const String driverLocation = '$driverMe/location';

  /// Vehicle capabilities for ACTIVE drivers (profile editing).
  ///
  /// - `GET` — read saved `vehicleTypes` / `fuelTypes` / `gearTypes`
  /// - `PATCH` — partial update (at least one array required)
  static const String driverVehicleCapabilities =
      '$driverMe/vehicle-capabilities';

  /// `GET /driver/me/bank` — payout account + passbook for the profile screen.
  static const String driverBank = '$driverMe/bank';

  /// `POST /driver/me/bank/passbook/upload-url`
  static const String driverBankPassbookUploadUrl =
      '$driverBank/passbook/upload-url';

  /// `POST /driver/me/bank/passbook/complete`
  static const String driverBankPassbookComplete =
      '$driverBank/passbook/complete';

  /// Residential address for ACTIVE drivers (`GET` / `PUT`).
  static const String driverAddress = '$driverMe/address';

  /// `GET /driver/me/documents`
  static const String driverDocuments = '$driverMe/documents';

  /// `GET /driver/me/documents/{type}` — `PCC` | `PAN` | `AADHAAR` | `DRIVING_LICENCE`
  static String driverDocumentByType(String documentType) =>
      '$driverDocuments/$documentType';

  /// `POST /driver/me/documents/{type}/upload-url` — signed-in re-upload.
  static String driverDocumentUploadUrl(String documentType) =>
      '$driverDocuments/$documentType/upload-url';

  /// `POST /driver/me/documents/{type}/complete` — confirm re-upload → pending review.
  static String driverDocumentComplete(String documentType) =>
      '$driverDocuments/$documentType/complete';

  /// `POST /driver-onboarding/profile-picture/upload-url`
  ///
  /// Requires the onboarding bearer (not the access token).
  static const String onboardingProfilePictureUploadUrl =
      '$driverOnboarding/profile-picture/upload-url';

  /// `POST /driver-onboarding/profile-picture/complete`
  ///
  /// Body: `{ "objectKey": "..." }`. Requires the onboarding bearer.
  static const String onboardingProfilePictureComplete =
      '$driverOnboarding/profile-picture/complete';

  /// `POST /driver/me/profile-picture/upload-url` — signed-in driver.
  static const String driverProfilePictureUploadUrl =
      '$driverMe/profile-picture/upload-url';

  /// `POST /driver/me/profile-picture/complete` — signed-in driver.
  static const String driverProfilePictureComplete =
      '$driverMe/profile-picture/complete';

  /// In-app notifications for the signed-in driver (`/driver/notifications`).
  static const String driverNotifications = '/driver/notifications';

  /// `PATCH /driver/notifications/{id}/read`
  static String driverNotificationRead(String id) =>
      '$driverNotifications/$id/read';

  /// `PATCH /driver/notifications/mark-all-read`
  static const String driverNotificationsMarkAllRead =
      '$driverNotifications/mark-all-read';

  /// `POST /driver/me/email/send-otp` — start email update verification.
  static const String driverEmailSendOtp = '$driverMe/email/send-otp';

  /// `POST /driver/me/email/verify-otp` — confirm email update.
  static const String driverEmailVerifyOtp = '$driverMe/email/verify-otp';

  /// `POST /driver/me/phone/send-otp` — start phone update verification.
  static const String driverPhoneSendOtp = '$driverMe/phone/send-otp';

  /// `POST /driver/me/phone/verify-otp` — confirm phone update.
  static const String driverPhoneVerifyOtp = '$driverMe/phone/verify-otp';

  /// `POST /driver/me/password` — change password with current password check.
  static const String driverChangePassword = '$driverMe/password';
}
