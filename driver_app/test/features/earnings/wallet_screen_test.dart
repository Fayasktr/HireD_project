import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/pages/wallet_screen.dart';
import 'package:flutter/material.dart';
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
      MaterialApp(home: WalletScreen(controller: controller)),
    );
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
      expect(find.byType(PopupMenuButton<String>), findsNothing);

      pending.ignore();
    });

    testWidgets(
      'should show the total and the recent trip when the load succeeds',
      (tester) async {
        repository.summaryResult = Right(octoberSummary);
        repository.transactionsResult = Right([octoberCredit]);

        await pump(tester);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        await tester.pump();

        expect(find.text('₹4,105'), findsOneWidget);
        expect(find.text('₹48,750'), findsOneWidget);
        expect(find.text('Trip #HD-1024'), findsOneWidget);
        expect(find.byType(PopupMenuButton<String>), findsOneWidget);
      },
    );

    testWidgets(
      'should show the empty message and the lifetime total when there are no credits',
      (tester) async {
        repository.summaryResult = Right(octoberSummary);
        repository.transactionsResult = const Right([]);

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
      repository.summaryResult = const Left(NetworkFailure('offline'));

      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      expect(find.text('offline'), findsOneWidget);
      expect(find.text(EarningsStrings.retry), findsOneWidget);
    });

    testWidgets('should load again when retry is tapped', (tester) async {
      repository.summaryResult = const Left(NetworkFailure('offline'));
      await pump(tester);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);
      await tester.pump();

      repository.summaryResult = Right(octoberSummary);
      repository.transactionsResult = Right([octoberCredit]);
      await tester.tap(find.text(EarningsStrings.retry));
      await tester.pump();

      expect(repository.summaryCalls, 2);
      expect(find.text('Trip #HD-1024'), findsOneWidget);
    });
  });
}
