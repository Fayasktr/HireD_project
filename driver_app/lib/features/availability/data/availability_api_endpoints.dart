/// Path strings for the Availability feature only.
///
/// Relative to [ApiConstants.baseUrl] (`…/api/v1`).
class AvailabilityApiEndpoints {
  AvailabilityApiEndpoints._();

  /// `GET` / `PATCH /api/v1/driver/availability`
  static const String availabilityApiEndpoint = '/driver/availability';

  /// `POST /api/v1/driver/leave-requests`
  static const String leaveRequestsApiEndpoint = '/driver/leave-requests';

  /// Alias kept for existing call sites / tests.
  static const String getAvailabilityApiEndpoint = availabilityApiEndpoint;
}
