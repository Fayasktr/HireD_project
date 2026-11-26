/// Operational category for a trip (API `category`).
enum TripCategory {
  delivery,
  returnTrip,
  vehicleChange,
  otherWorks;

  static const TripCategory apiDefault = TripCategory.delivery;

  String get apiValue => switch (this) {
        TripCategory.delivery => 'DELIVERY',
        TripCategory.returnTrip => 'RETURN',
        TripCategory.vehicleChange => 'VEHICLE_CHANGE',
        TripCategory.otherWorks => 'OTHER_WORKS',
      };

  static TripCategory fromApi(String? raw) {
    switch (raw?.toUpperCase()) {
      case 'RETURN':
        return TripCategory.returnTrip;
      case 'VEHICLE_CHANGE':
        return TripCategory.vehicleChange;
      case 'OTHER_WORKS':
        return TripCategory.otherWorks;
      case 'DELIVERY':
      default:
        return apiDefault;
    }
  }
}
