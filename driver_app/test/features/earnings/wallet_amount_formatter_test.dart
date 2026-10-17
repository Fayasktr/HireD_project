import 'package:driver_app/features/earnings/domain/services/wallet_amount_formatter.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const formatter = WalletAmountFormatter();

  group('WalletAmountFormatter', () {
    test(
      'should show a rupee sign and no grouping when the amount is below 1000',
      () {
        expect(formatter.formatRupees(0), '₹0');
        expect(formatter.formatRupees(999), '₹999');
      },
    );

    test('should group thousands when the amount crosses 1000', () {
      expect(formatter.formatRupees(1000), '₹1,000');
      expect(formatter.formatRupees(4105), '₹4,105');
    });

    test('should group lakhs when the amount crosses 100000', () {
      expect(formatter.formatRupees(99999), '₹99,999');
      expect(formatter.formatRupees(48750), '₹48,750');
      expect(formatter.formatRupees(100000), '₹1,00,000');
    });
  });
}
