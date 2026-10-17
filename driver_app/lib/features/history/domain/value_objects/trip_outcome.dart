/// Terminal outcome of a trip shown in History.
///
/// Unknown server values map to [unknown] and render as a neutral "Closed" badge.
enum TripOutcome {
  completed,
  closedByAdmin,
  released,
  missed,
  cancelled,
  unknown,
}
