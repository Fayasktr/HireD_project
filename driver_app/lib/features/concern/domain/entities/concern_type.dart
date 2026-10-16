/// Concern kind sent to the API.
enum ConcernType {
  preTrip,
  emergency,
}

extension ConcernTypeApiX on ConcernType {
  String get apiValue => switch (this) {
    ConcernType.preTrip => 'PRE_TRIP',
    ConcernType.emergency => 'EMERGENCY',
  };
}
