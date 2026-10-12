/// Geographic point used for trip audit (start / close).
class TripLocation {
  const TripLocation({
    required this.latitude,
    required this.longitude,
  });

  final double latitude;
  final double longitude;
}
