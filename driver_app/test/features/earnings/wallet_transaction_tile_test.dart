import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_transaction_tile.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Future<void> pumpTile(
    WidgetTester tester,
    WalletTransactionPreview transaction,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WalletTransactionTile(transaction: transaction),
        ),
      ),
    );
  }

  group('WalletTransactionTile', () {
    testWidgets('should show trip credit amount and balance', (tester) async {
      await pumpTile(
        tester,
        const WalletTransactionPreview(
          tripLabel: 'Trip #HD-1024',
          routeLabel: 'Marine Drive → Infopark',
          whenLabel: 'Today · 11:26 AM',
          amountLabel: '+₹855',
          balanceLabel: '₹4,105',
          marksLatest: true,
        ),
      );

      expect(find.text('Trip #HD-1024'), findsOneWidget);
      expect(find.text('+₹855'), findsOneWidget);
      expect(find.text(EarningsStrings.balanceAfter('₹4,105')), findsOneWidget);
    });

    testWidgets('should show payroll badge and not-in-wallet for salary', (
      tester,
    ) async {
      await pumpTile(
        tester,
        const WalletTransactionPreview(
          tripLabel: 'November salary',
          routeLabel: EarningsStrings.salaryInformationalHint,
          whenLabel: '01 Nov · Payroll',
          amountLabel: '+₹25,000',
          balanceLabel: '₹4,625',
          entryType: WalletEntryType.salaryAccrual,
          badgeLabel: EarningsStrings.payrollBadge,
          showBalanceAfter: false,
        ),
      );

      expect(find.text('November salary'), findsOneWidget);
      expect(find.text(EarningsStrings.payrollBadge), findsOneWidget);
      expect(find.text(EarningsStrings.notInWalletBalance), findsOneWidget);
      expect(find.byIcon(Icons.payments_outlined), findsOneWidget);
    });

    testWidgets('should show on-hold badge for held trips', (tester) async {
      await pumpTile(
        tester,
        const WalletTransactionPreview(
          tripLabel: 'Trip #HD-VC-3370',
          routeLabel: 'Aluva → Kochi',
          whenLabel: 'Today · 3:30 PM',
          amountLabel: '+₹500',
          balanceLabel: '₹1,463',
          badgeLabel: EarningsStrings.onHoldBadge,
          detailLabel: '25% of ₹2,000',
          showBalanceAfter: false,
          isHeld: true,
        ),
      );

      expect(find.text(EarningsStrings.onHoldBadge), findsOneWidget);
      expect(find.text('25% of ₹2,000'), findsOneWidget);
      expect(find.text(EarningsStrings.notInWalletBalance), findsOneWidget);
      expect(find.byIcon(Icons.hourglass_top_rounded), findsOneWidget);
    });

    testWidgets('should show debit amount and payout badge', (tester) async {
      await pumpTile(
        tester,
        const WalletTransactionPreview(
          tripLabel: 'Driver payout settlement',
          routeLabel: '',
          whenLabel: 'Today · 3:30 PM',
          amountLabel: '-₹500',
          balanceLabel: '₹963',
          entryType: WalletEntryType.payout,
          badgeLabel: EarningsStrings.payoutBadge,
          isDebit: true,
        ),
      );

      expect(find.text('Driver payout settlement'), findsOneWidget);
      expect(find.text('-₹500'), findsOneWidget);
      expect(find.text(EarningsStrings.payoutBadge), findsOneWidget);
      expect(find.byIcon(Icons.south_west_rounded), findsOneWidget);
      expect(find.text(EarningsStrings.balanceAfter('₹963')), findsOneWidget);
    });
  });
}
