enum ExpenseType {
  fuel,
  toll,
  parking,
  food,
  accommodation,
  other,
}

class TripExpense {
  const TripExpense({
    required this.id,
    required this.type,
    required this.amountRupees,
    this.description,
    this.receiptUrl,
  });

  final String id;
  final ExpenseType type;
  final int amountRupees;
  final String? description;
  final String? receiptUrl;
}
