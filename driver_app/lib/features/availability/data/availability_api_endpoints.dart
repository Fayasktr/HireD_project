/// Path strings for the Availability feature only.
///
/// Change these here when the backend renames routes. Real HTTP clients and the
/// dummy datasource both read from this class.
class AvailabilityApiEndpoints {
  AvailabilityApiEndpoints._();

  /// `GET` — load unavailable + trip-assigned dates.
  static const String getAvailabilityApiEndpoint = '/driver/availability';

  /// `PUT` — replace the full unavailable-dates list.
  static const String saveAvailabilityApiEndpoint = '/driver/availability';

  /// `DELETE` — remove one unavailable day (`yyyy-MM-dd`).
  static String removeUnavailableDateApiEndpoint(String isoDate) =>
      '/driver/availability/$isoDate';
}
