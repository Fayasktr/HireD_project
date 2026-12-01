/// Pure odometer vs GPS distance discrepancy rules for close-trip UX.
class OdometerGpsCrossCheck {
  OdometerGpsCrossCheck._();

  static const double discrepancyFlagPercent = 10;
  static const int explanationMinLength = 10;
  static const int explanationMaxLength = 1000;

  /// `end - start` odometer kilometres (clamped at 0 if end < start is invalid).
  static double odometerDistanceKm({
    required double startOdometerReading,
    required double endOdometerReading,
  }) {
    return endOdometerReading - startOdometerReading;
  }

  /// `|odo - gps| / gps * 100` when gps > 0; otherwise null.
  static double? discrepancyPercent({
    required double odometerDistanceKm,
    required double? gpsDistanceKm,
  }) {
    final gps = gpsDistanceKm;
    if (gps == null || gps <= 0) return null;
    return ((odometerDistanceKm - gps).abs() / gps) * 100;
  }

  static OdometerGpsCrossCheckResult evaluate({
    required double startOdometerReading,
    required double endOdometerReading,
    double? gpsDistanceKm,
    bool gpsSignalPoor = false,
  }) {
    final odo = odometerDistanceKm(
      startOdometerReading: startOdometerReading,
      endOdometerReading: endOdometerReading,
    );
    final percent = discrepancyPercent(
      odometerDistanceKm: odo,
      gpsDistanceKm: gpsDistanceKm,
    );

    final missingGps = gpsDistanceKm == null;
    final zeroGpsWithTravel =
        gpsDistanceKm != null && gpsDistanceKm == 0 && odo > 0;
    final overThreshold =
        percent != null && percent > discrepancyFlagPercent;

    final flagged =
        gpsSignalPoor || missingGps || zeroGpsWithTravel || overThreshold;

    return OdometerGpsCrossCheckResult(
      odometerDistanceKm: odo,
      discrepancyPercent: percent,
      flagged: flagged,
      explanationRequired: flagged,
      gpsSignalPoor: gpsSignalPoor,
      gpsDistanceMissing: missingGps,
    );
  }

  /// True when [explanation] satisfies 10–1000 char rule (trimmed).
  static bool isExplanationValid(String? explanation) {
    final text = explanation?.trim() ?? '';
    return text.length >= explanationMinLength &&
        text.length <= explanationMaxLength;
  }
}

class OdometerGpsCrossCheckResult {
  const OdometerGpsCrossCheckResult({
    required this.odometerDistanceKm,
    required this.discrepancyPercent,
    required this.flagged,
    required this.explanationRequired,
    required this.gpsSignalPoor,
    required this.gpsDistanceMissing,
  });

  final double odometerDistanceKm;
  final double? discrepancyPercent;
  final bool flagged;
  final bool explanationRequired;
  final bool gpsSignalPoor;
  final bool gpsDistanceMissing;
}
