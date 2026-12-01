/// Commercial channel for a trip (API `entityType`).
enum TripEntityType {
  b2b,
  b2c;

  static const TripEntityType apiDefault = TripEntityType.b2b;

  String get apiValue => switch (this) {
        TripEntityType.b2b => 'B2B',
        TripEntityType.b2c => 'B2C',
      };

  static TripEntityType fromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'B2C':
        return TripEntityType.b2c;
      case 'B2B':
      default:
        return apiDefault;
    }
  }
}
