/// Transmission types a driver can operate.
enum GearType {
  manual(label: 'Manual', apiValue: 'MANUAL'),
  automatic(label: 'Automatic', apiValue: 'AUTOMATIC');

  const GearType({required this.label, required this.apiValue});

  final String label;

  /// Value sent in the `gearTypes` request array.
  final String apiValue;

  static GearType? fromApiValue(String? value) {
    if (value == null) return null;
    final normalized = value.trim().toUpperCase();
    for (final type in values) {
      if (type.apiValue == normalized) return type;
    }
    return null;
  }
}
