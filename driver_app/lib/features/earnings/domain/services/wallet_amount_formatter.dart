/// Renders a whole-rupee amount with Indian grouping, for example `₹4,105`.
class WalletAmountFormatter {
  const WalletAmountFormatter();

  String formatRupees(int rupees) {
    final sign = rupees < 0 ? '-' : '';
    final digits = rupees.abs().toString();
    return '$sign₹${_groupIndian(digits)}';
  }

  String _groupIndian(String digits) {
    if (digits.length <= 3) return digits;

    final lastThree = digits.substring(digits.length - 3);
    var rest = digits.substring(0, digits.length - 3);
    final parts = <String>[];

    while (rest.length > 2) {
      parts.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) parts.insert(0, rest);

    return '${parts.join(',')},$lastThree';
  }
}
