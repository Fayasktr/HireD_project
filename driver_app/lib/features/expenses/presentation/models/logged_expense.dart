/// One expense line on the log-expenses screen.
class LoggedExpense {
  const LoggedExpense({
    required this.id,
    required this.type,
    required this.amount,
    this.note,
    this.receiptPath,
  });

  final String id;
  final String type;
  final double amount;
  final String? note;

  /// Local file path of the receipt image, if the driver attached one.
  final String? receiptPath;
}
