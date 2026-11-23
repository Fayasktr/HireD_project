import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_ledger_direction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/mappers/wallet_presentation_mapper.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  const mapper = WalletPresentationMapper();
  final nowUtc = DateTime.utc(2026, 11, 22, 10);
  const ist = Duration(hours: 5, minutes: 30);

  group('WalletPresentationMapper', () {
    test('should keep Phase 1 layout fields for commission drivers', () {
      final preview = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: octoberSummary,
          transactions: const [],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.showSalaryBreakdown, isFalse);
      expect(preview.heroLabel, EarningsStrings.thisMonthEarnings);
      expect(preview.lifetimeLabel, EarningsStrings.totalEarned);
      expect(preview.shareNotice, EarningsStrings.shareNoticeCommission);
      expect(preview.emptyBody, EarningsStrings.emptyBody);
      expect(preview.monthEarnings, '₹4,105');
    });

    test('should map outsourced share notice and agreed-share detail', () {
      final preview = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: outsourcedSummary,
          transactions: [outsourcedTripCredit],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.driverType, WalletDriverType.outsourced);
      expect(preview.showSalaryBreakdown, isFalse);
      expect(preview.shareNotice, EarningsStrings.shareNoticeOutsourced);
      expect(preview.transactions.single.detailLabel, EarningsStrings.agreedShare);
      expect(preview.transactions.single.tripLabel, 'Trip #HD-OUT-1');
    });

    test('should map salaried salary + trip breakdown for the card', () {
      final preview = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: salariedSummary,
          transactions: [salaryAccrual, salariedTripCredit],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.showSalaryBreakdown, isTrue);
      expect(preview.heroLabel, EarningsStrings.thisMonthCompensation);
      expect(preview.lifetimeLabel, EarningsStrings.lifetimeTripEarnings);
      expect(preview.monthSalary, '₹25,000');
      expect(preview.monthTripEarnings, '₹4,625');
      expect(preview.monthTotalCompensation, '₹29,625');
      expect(preview.salaryStatusLabel, EarningsStrings.salaryStatusAccrued);
      expect(preview.shareNotice, EarningsStrings.shareNoticeSalaried);
      expect(preview.emptyBody, EarningsStrings.emptyBodySalaried);
      expect(preview.transactions.first.isSalaryLine, isTrue);
      expect(preview.transactions.first.badgeLabel, EarningsStrings.payrollBadge);
      expect(preview.transactions.first.showBalanceAfter, isFalse);
      expect(preview.transactions[1].detailLabel, '25% of ₹1,850');
      expect(preview.transactions[1].amountLabel, '+₹463');
    });

    test('should map payout debits and held trips from Phase 2 rows', () {
      final preview = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: salariedSummary,
          transactions: [payoutDebit, heldTripCredit],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.transactions.first.amountLabel, '-₹500');
      expect(preview.transactions.first.isDebit, isTrue);
      expect(preview.transactions.first.badgeLabel, EarningsStrings.payoutBadge);
      expect(preview.transactions.first.showBalanceAfter, isTrue);
      expect(preview.transactions[1].isHeld, isTrue);
      expect(preview.transactions[1].badgeLabel, EarningsStrings.onHoldBadge);
      expect(preview.transactions[1].showBalanceAfter, isFalse);
      expect(preview.transactions[1].detailLabel, '25% of ₹2,000');
    });

    test('should fall back to default titles for untitled non-trip rows', () {
      final preview = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: octoberSummary,
          transactions: [
            WalletTransaction(
              entryType: WalletEntryType.adjustment,
              direction: WalletLedgerDirection.credit,
              tripCode: '',
              routeLabel: '',
              title: 'Manual adjustment',
              creditedAtUtc: nowUtc,
              amountRupees: 100,
              balanceAfterRupees: 100,
            ),
            WalletTransaction(
              entryType: WalletEntryType.deduction,
              direction: WalletLedgerDirection.debit,
              tripCode: '',
              routeLabel: '',
              title: 'Penalty deduction',
              creditedAtUtc: nowUtc,
              amountRupees: 50,
              balanceAfterRupees: 50,
            ),
          ],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.transactions[0].tripLabel, 'Manual adjustment');
      expect(preview.transactions[0].amountLabel, '+₹100');
      expect(preview.transactions[1].tripLabel, 'Penalty deduction');
      expect(preview.transactions[1].amountLabel, '-₹50');
      expect(preview.transactions[1].isDebit, isTrue);
    });

    test('should map paid and on-hold salary status labels', () {
      WalletSummary summaryWith(WalletSalaryStatus status) {
        return WalletSummary(
          totalEarnedRupees: 1,
          monthEarningsRupees: 1,
          lastCreditedAtUtc: null,
          driverType: WalletDriverType.salaried,
          monthSalaryRupees: 25000,
          monthTotalCompensationRupees: 25001,
          salary: WalletSalaryInfo(
            monthlySalaryRupees: 25000,
            salaryPayoutPercent: 25,
            isInformationalOnly: true,
            payrollMonth: '2026-11',
            status: status,
          ),
        );
      }

      final paid = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: summaryWith(WalletSalaryStatus.paid),
          transactions: const [],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );
      final held = mapper.toPreview(
        snapshot: WalletSnapshot(
          summary: summaryWith(WalletSalaryStatus.onHold),
          transactions: const [],
        ),
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(paid.salaryStatusLabel, EarningsStrings.salaryStatusPaid);
      expect(held.salaryStatusLabel, EarningsStrings.salaryStatusOnHold);
    });

    test('should not show percent detail when commission percent is 100', () {
      final preview = mapper.toPreview(
        snapshot: octoberSnapshot,
        nowUtc: nowUtc,
        utcOffset: ist,
      );

      expect(preview.transactions.single.detailLabel, isNull);
      expect(preview.transactions.single.tripLabel, 'Trip #HD-1024');
    });
  });
}
