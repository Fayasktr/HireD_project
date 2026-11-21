/// B2C trip shape when [TripEntityType.b2c] (API `b2cType`).
enum TripB2cType {
  oneWay,
  roundTrip;

  String get apiValue => switch (this) {
        TripB2cType.oneWay => 'ONE_WAY',
        TripB2cType.roundTrip => 'ROUND_TRIP',
      };

  static TripB2cType? fromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'ONE_WAY':
        return TripB2cType.oneWay;
      case 'ROUND_TRIP':
        return TripB2cType.roundTrip;
      default:
        return null;
    }
  }
}
