/// Formats trip timestamps in the device local time zone (rule 19).
class TripTimeFormatter {
  const TripTimeFormatter();

  /// Formats [utcOrLocal] for display using [deviceTimeZoneOffset].
  String formatForDisplay(
    DateTime utcOrLocal, {
    required Duration deviceTimeZoneOffset,
  }) {
    final utc = utcOrLocal.isUtc ? utcOrLocal : utcOrLocal.toUtc();
    final local = utc.add(deviceTimeZoneOffset);
    final hour = local.hour.toString().padLeft(2, '0');
    final minute = local.minute.toString().padLeft(2, '0');
    return '$hour:$minute';
  }
}
