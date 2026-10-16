/// Optional GPS point captured with an emergency concern.
class ConcernLocation {
  const ConcernLocation({
    required this.latitude,
    required this.longitude,
  });

  final double latitude;
  final double longitude;
}
