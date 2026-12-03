/// Central place for Trip Management HTTP paths.
///
/// Change a path here when the backend renames a route — nowhere else.
class TripManagementEndpointManager {
  TripManagementEndpointManager._();

  static const String _base = '/driver/trips';

  /// `GET /api/v1/driver/trips`
  static String get tripsGettingApiEndpoint => _base;

  /// `POST /api/v1/driver/trips/:tripId/start-selfie/upload-url`
  static String tripStartSelfieUploadUrlApiEndpoint(String tripId) =>
      '$_base/$tripId/start-selfie/upload-url';

  /// `POST /api/v1/driver/trips/:tripId/evidence/upload-url`
  static String tripEvidenceUploadUrlApiEndpoint(String tripId) =>
      '$_base/$tripId/evidence/upload-url';

  /// `POST /api/v1/driver/trips/:tripId/start`
  static String tripStartingApiEndpoint(String tripId) =>
      '$_base/$tripId/start';

  /// `PATCH /api/v1/driver/trips/:tripId/checklist`
  static String tripChecklistItemApiEndpoint(String tripId) =>
      '$_base/$tripId/checklist';

  /// `POST /api/v1/driver/trips/:tripId/expenses/receipt/upload-url`
  static String tripExpenseReceiptUploadUrlApiEndpoint(String tripId) =>
      '$_base/$tripId/expenses/receipt/upload-url';

  /// `POST /api/v1/driver/trips/:tripId/expenses`
  static String tripExpenseAddingApiEndpoint(String tripId) =>
      '$_base/$tripId/expenses';

  /// `PUT /api/v1/driver/trips/:tripId/expenses/zero`
  static String tripZeroExpensesApiEndpoint(String tripId) =>
      '$_base/$tripId/expenses/zero';

  /// `POST /api/v1/driver/trips/:tripId/close-selfie/upload-url`
  static String tripCloseSelfieUploadUrlApiEndpoint(String tripId) =>
      '$_base/$tripId/close-selfie/upload-url';

  /// `POST /api/v1/driver/trips/:tripId/close-selfie/verify`
  static String tripCloseSelfieVerifyApiEndpoint(String tripId) =>
      '$_base/$tripId/close-selfie/verify';

  /// `PUT /api/v1/driver/trips/:tripId/closure-evidence`
  static String tripClosureEvidenceApiEndpoint(String tripId) =>
      '$_base/$tripId/closure-evidence';

  /// `POST /api/v1/driver/trips/:tripId/closure-otp`
  static String tripClosureOtpApiEndpoint(String tripId) =>
      '$_base/$tripId/closure-otp';

  /// `POST /api/v1/driver/trips/:tripId/close`
  static String tripClosingApiEndpoint(String tripId) =>
      '$_base/$tripId/close';

  /// `POST /api/v1/driver/trips/:tripId/discrepancy-explanation`
  static String tripDiscrepancyExplanationApiEndpoint(String tripId) =>
      '$_base/$tripId/discrepancy-explanation';
}
