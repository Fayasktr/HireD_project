/// Transmission types a driver can operate.
enum GearType {
  manual(label: 'Manual', apiValue: 'MANUAL'),
  automatic(label: 'Automatic', apiValue: 'AUTOMATIC');

  const GearType({required this.label, required this.apiValue});

  final String label;

  /// Value sent in the `gearTypes` request array.
  final String apiValue;
}
