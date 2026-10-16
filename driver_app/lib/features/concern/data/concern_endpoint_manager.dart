/// Central place for Concern HTTP paths under `/api/v1`.
class ConcernEndpointManager {
  ConcernEndpointManager._();

  static const String _tripsBase = '/driver/trips';
  static const String _concernsBase = '/driver/concerns';

  /// `POST /api/v1/driver/trips/:tripId/concerns`
  static String createConcern(String tripId) => '$_tripsBase/$tripId/concerns';

  /// `GET /api/v1/driver/concerns`
  static String get concernHistory => _concernsBase;
}
