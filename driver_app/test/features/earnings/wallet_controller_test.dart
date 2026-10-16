import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/domain/usecases/load_driver_wallet_usecase.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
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

  group('WalletController', () {
    test('should show the credits when the wallet load succeeds', () async {
      repository.result = Right(octoberSnapshot);

      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      expect(controller.status, WalletStatus.loaded);
      expect(controller.snapshot?.transactions.single.tripCode, 'HD-1024');
      expect(controller.errorMessage, isNull);
      expect(controller.periodSelectionEnabled, isTrue);
    });

    test('should show the empty state when the month has no credits', () async {
      repository.result = Right(emptyOctoberSnapshot);

      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      expect(controller.status, WalletStatus.empty);
      expect(controller.snapshot?.summary.totalEarnedRupees, 48750);
      expect(controller.periodSelectionEnabled, isTrue);
    });

    test(
      'should show the failure and disable the month filter when the load fails',
      () async {
        repository.result = const Left(NetworkFailure('offline'));

        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.error);
        expect(controller.errorMessage, 'offline');
        expect(controller.snapshot, isNull);
        expect(controller.periodSelectionEnabled, isFalse);
      },
    );

    test(
      'should load again and clear the error when retry follows a failure',
      () async {
        repository.result = const Left(NetworkFailure('offline'));
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        repository.result = Right(octoberSnapshot);
        await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

        expect(controller.status, WalletStatus.loaded);
        expect(controller.errorMessage, isNull);
        expect(repository.walletCalls, 2);
      },
    );

    test(
      'should call the wallet once when load is tapped twice while in flight',
      () async {
        final gate = Completer<void>();
        repository.gate = () => gate.future;
        repository.result = Right(octoberSnapshot);

        final first = controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        final second = controller.load(nowUtc: nowUtc, utcOffset: istOffset);
        expect(controller.status, WalletStatus.loading);
        expect(controller.periodSelectionEnabled, isFalse);

        gate.complete();
        await Future.wait([first, second]);

        expect(repository.walletCalls, 1);
        expect(controller.status, WalletStatus.loaded);
      },
    );

    test('should reload with a new window when the period changes', () async {
      repository.result = Right(octoberSnapshot);
      await controller.load(nowUtc: nowUtc, utcOffset: istOffset);

      await controller.selectPeriod(WalletPeriod.today);

      expect(controller.period, WalletPeriod.today);
      expect(repository.walletCalls, 2);
      // Local 13 Oct 2026 day bounds in IST.
      expect(repository.fromUtc, DateTime.utc(2026, 10, 12, 18, 30));
      expect(repository.toUtc, DateTime.utc(2026, 10, 13, 18, 30));
    });
  });
}
