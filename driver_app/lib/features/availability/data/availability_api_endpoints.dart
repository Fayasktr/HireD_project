/// Path strings for the Availability feature only.
///
/// Relative to [ApiConstants.baseUrl] (`…/api/v1`). Change these here when
/// the backend renames routes.
class AvailabilityApiEndpoints {
  AvailabilityApiEndpoints._();

  /// `GET /api/v1/driver/availability`
  static const String getAvailabilityApiEndpoint = '/driver/availability';

  /// `PUT /api/v1/driver/availability` — replace the full unavailable list.
  static const String saveAvailabilityApiEndpoint = '/driver/availability';
}
