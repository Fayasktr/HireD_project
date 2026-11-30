import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/pages/wallet_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeWalletRepository repository;
  late WalletController controller;

  final nowUtc = DateTime.utc(2026, 10, 12, 20, 40);

  setUp(() {
    repository = FakeWalletRepository();
    controller = WalletController(LoadDriverWalletUseCase(repository));
  });

  tearDown(() => controller.dispose());

  Future<void> pump(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: WalletScreen(
          controller: controller,
          nowUtc: nowUtc,
          utcOffset: istOffset,
        ),
      ),
    );
  }

  Future<void> reveal(WidgetTester tester, Finder target) async {
    await tester.scrollUntilVisible(
      target,
      240,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
  }

  group('WalletScreen', () {
    testWidgets('should show a loading label when the wallet is loading', (
      tester,
    ) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });
      await pump(tester);
      final pending = controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      expect(
        find.bySemanticsLabel(EarningsStrings.loadingLabel),
        findsOneWidget,
      );
      expect(find.byType(PopupMenuButton<WalletPeriod>), findsNothing);

      pending.ignore();
    });

    testWidgets(
      'should show the total and the recent trip when the load succeeds',
      (tester) async {
        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text('₹4,105'), findsOneWidget);
        expect(find.text('₹48,750'), findsOneWidget);
        expect(find.text('Trip #HD-1024'), findsOneWidget);
        expect(find.byType(PopupMenuButton<WalletPeriod>), findsNothing);
        expect(find.text(EarningsStrings.viewMore), findsOneWidget);
        expect(find.text(EarningsStrings.thisMonthEarnings), findsOneWidget);
        expect(
          find.text(EarningsStrings.shareNoticeCommission),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'should show salary and trip breakdown when the driver is salaried',
      (tester) async {
        repository.earningsResult = Right(salariedSummary);
        repository.monthTransactionsResult = Right([
          salaryAccrual,
          salariedTripCredit,
        ]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text(EarningsStrings.thisMonthCompensation), findsOneWidget);
        expect(find.text(EarningsStrings.monthSalary), findsOneWidget);
        expect(find.text(EarningsStrings.monthTripEarnings), findsOneWidget);
        expect(find.text('₹29,625'), findsOneWidget);
        expect(find.text('₹25,000'), findsWidgets);
        expect(find.text(EarningsStrings.shareNoticeSalaried), findsOneWidget);
        expect(find.text(EarningsStrings.lifetimeTripEarnings), findsOneWidget);
        expect(find.text(EarningsStrings.salaryStatusAccrued), findsOneWidget);

        await reveal(tester, find.text('November salary'));
        expect(find.text(EarningsStrings.payrollBadge), findsNothing);
        expect(find.text(EarningsStrings.notInWalletBalance), findsOneWidget);

        await reveal(tester, find.text('Trip #HD-VC-3368'));
        expect(find.text('25% of ₹1,850'), findsOneWidget);
      },
    );

    testWidgets(
      'should show payout debit and held trip badge in the ledger',
      (tester) async {
        repository.earningsResult = Right(salariedSummary);
        repository.monthTransactionsResult = Right([
          payoutDebit,
          heldTripCredit,
          salariedTripCredit,
          salaryAccrual,
        ]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        await reveal(tester, find.text('Driver payout settlement'));
        expect(find.text('-₹500'), findsOneWidget);
        expect(find.text(EarningsStrings.payoutBadge), findsNothing);

        await reveal(tester, find.text('Trip #HD-VC-3370'));
        expect(find.text(EarningsStrings.onHoldBadge), findsOneWidget);

        await reveal(tester, find.text('November salary'));
        expect(find.text(EarningsStrings.payrollBadge), findsNothing);
      },
    );

    testWidgets(
      'should show outsourced notice and agreed-share trip detail',
      (tester) async {
        repository.earningsResult = Right(outsourcedSummary);
        repository.monthTransactionsResult = Right([outsourcedTripCredit]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text(EarningsStrings.thisMonthEarnings), findsOneWidget);
        expect(
          find.text(EarningsStrings.shareNoticeOutsourced),
          findsOneWidget,
        );
        expect(find.text('Trip #HD-OUT-1'), findsOneWidget);
        expect(find.text(EarningsStrings.agreedShare), findsOneWidget);
        expect(find.text('+₹750'), findsOneWidget);
      },
    );

    testWidgets(
      'should show salaried empty-body copy when there are no ledger rows',
      (tester) async {
        repository.earningsResult = Right(salariedSummary);
        repository.monthTransactionsResult = const Right([]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text(EarningsStrings.emptyTitle), findsOneWidget);
        expect(find.text(EarningsStrings.emptyBodySalaried), findsOneWidget);
        expect(find.text(EarningsStrings.thisMonthCompensation), findsOneWidget);
        expect(find.text('₹29,625'), findsOneWidget);
      },
    );

    testWidgets('should offer period filters on All transactions', (
      tester,
    ) async {
      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      await tester.tap(find.text(EarningsStrings.viewMore));
      await tester.pumpAndSettle();

      expect(find.text(EarningsStrings.allTransactionsTitle), findsOneWidget);
      await tester.tap(find.byType(PopupMenuButton<WalletPeriod>));
      await tester.pumpAndSettle();

      expect(find.text(EarningsStrings.today).hitTestable(), findsOneWidget);
      expect(find.text(EarningsStrings.thisWeek).hitTestable(), findsOneWidget);
      expect(find.text(EarningsStrings.thisMonth).hitTestable(), findsWidgets);
      expect(find.text(EarningsStrings.allTime).hitTestable(), findsOneWidget);
      expect(find.text(EarningsStrings.custom).hitTestable(), findsOneWidget);
    });

    testWidgets('should open the date range dialog when Custom is chosen', (
      tester,
    ) async {
      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      await tester.tap(find.text(EarningsStrings.viewMore));
      await tester.pumpAndSettle();

      await tester.tap(find.byType(PopupMenuButton<WalletPeriod>));
      await tester.pumpAndSettle();
      await tester.tap(find.text(EarningsStrings.custom).hitTestable());
      await tester.pumpAndSettle();

      expect(find.byType(DateRangePickerDialog), findsOneWidget);
      expect(find.byType(Dialog), findsOneWidget);
      expect(find.text(EarningsStrings.customRangeHelp), findsOneWidget);
      expect(find.text(EarningsStrings.customRangeApply), findsOneWidget);
      expect(find.byType(CloseButton), findsOneWidget);
    });

    testWidgets(
      'should show the empty message and the lifetime total when there are no credits',
      (tester) async {
        repository.monthTransactionsResult = const Right([]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text(EarningsStrings.emptyTitle), findsOneWidget);
        expect(find.text('₹48,750'), findsOneWidget);
        expect(find.text('Trip #HD-1024'), findsNothing);
      },
    );

    testWidgets('should show the error message when the load fails', (
      tester,
    ) async {
      repository.earningsResult = const Left(NetworkFailure('offline'));

      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      expect(find.text('offline'), findsOneWidget);
      expect(find.text(EarningsStrings.retry), findsOneWidget);
    });

    testWidgets(
      'should keep the wallet card and show offline banner when refresh is offline',
      (tester) async {
        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        repository.earningsResult = const Left(NetworkFailure('offline'));
        await controller.refresh(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();
        await tester.pumpAndSettle();

        expect(find.text('₹4,105'), findsOneWidget);
        expect(find.text('₹48,750'), findsOneWidget);
        expect(controller.showingCachedOffline, isTrue);
        expect(controller.transactionsErrorMessage, isNull);
        expect(find.byType(AppInlineBanner), findsOneWidget);
        final banner =
            tester.widget<AppInlineBanner>(find.byType(AppInlineBanner));
        expect(banner.visible, isTrue);
        expect(banner.message, EarningsStrings.offlineBannerMessage);
        expect(find.text('No internet connection'), findsNothing);
      },
    );

    testWidgets('should load again when retry is tapped', (tester) async {
      repository.earningsResult = const Left(NetworkFailure('offline'));
      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      repository.earningsResult = Right(octoberSummary);
      await tester.tap(find.text(EarningsStrings.retry));
      await tester.pump();

      expect(repository.earningsCalls, 2);
      expect(repository.monthTransactionCalls, 1);
      expect(find.text('Trip #HD-1024'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh on the loaded wallet', (
      tester,
    ) async {
      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      expect(find.byType(RefreshIndicator), findsOneWidget);

      await tester.fling(
        find.byType(RefreshIndicator),
        const Offset(0, 300),
        1000,
      );
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));

      expect(repository.earningsCalls, greaterThanOrEqualTo(2));
      expect(repository.monthTransactionCalls, greaterThanOrEqualTo(2));
      expect(find.text('₹4,105'), findsOneWidget);
    });

    testWidgets(
      'should keep the earnings card when the period filter reloads',
      (tester) async {
        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        final gate = Completer<void>();
        repository.gate = () => gate.future;
        repository.rangeTransactionsResult = Right([octoberCredit]);

        final pending = controller.selectPeriod(WalletPeriod.today);
        await tester.pump();

        expect(find.text('₹4,105'), findsOneWidget);
        expect(find.text('₹48,750'), findsOneWidget);
        expect(
          find.bySemanticsLabel(EarningsStrings.loadingLabel),
          findsNothing,
        );
        expect(
          find.bySemanticsLabel(EarningsStrings.loadingTransactionsLabel),
          findsOneWidget,
        );

        gate.complete();
        await pending;
        await tester.pump();

        expect(find.text('Trip #HD-1024'), findsOneWidget);
        expect(repository.earningsCalls, 1);
      },
    );
  });
}
