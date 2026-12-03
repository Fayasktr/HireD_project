/// One saved expense row from GET /driver/trips `expenses`.
class TripSavedExpense {
  const TripSavedExpense({
    required this.id,
    required this.type,
    required this.amount,
    this.description,
    this.receiptPath,
    this.status = '',
    this.createdAt,
  });

  final String id;

  /// API enum value, e.g. `TOLL`, `FUEL`.
  final String type;
  final double amount;
  final String? description;
  final String? receiptPath;
  final String status;
  final DateTime? createdAt;

  factory TripSavedExpense.fromJson(Map<String, dynamic> json) {
    final amount = json['amount'];
    return TripSavedExpense(
      id: json['id'] as String? ?? '',
      type: json['type'] as String? ?? '',
      amount: amount is num ? amount.toDouble() : 0,
      description: json['description'] as String?,
      receiptPath: json['receiptPath'] as String?,
      status: json['status'] as String? ?? '',
      createdAt: json['createdAt'] is String
          ? DateTime.tryParse(json['createdAt'] as String)
          : null,
    );
  }
}
