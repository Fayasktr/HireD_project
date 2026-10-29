/// Fuel systems a driver can operate.
enum FuelType {
  electric(label: 'Electric', apiValue: 'ELECTRIC'),
  fuel(label: 'Fuel', apiValue: 'FUEL');

  const FuelType({required this.label, required this.apiValue});

  final String label;

  /// Value sent in the `fuelTypes` request array.
  final String apiValue;

  static FuelType? fromApiValue(String? value) {
    if (value == null) return null;
    final normalized = value.trim().toUpperCase();
    for (final type in values) {
      if (type.apiValue == normalized) return type;
    }
    return null;
  }
}
