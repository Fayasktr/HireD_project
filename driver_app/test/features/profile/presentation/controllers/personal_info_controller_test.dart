import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late PersonalInfoController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = PersonalInfoController(GetDriverPersonalInfo(repository));
  });

  tearDown(() => controller.dispose());

  group('PersonalInfoController load', () {
    test('should expose loading then loaded when personal info succeeds',
        () async {
      repository.delay = const Duration(milliseconds: 30);
      final future = controller.load();

      expect(controller.phase, ProfileLoadPhase.loading);
      expect(controller.info, isNull);

      await future;

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.info?.driverCode, 'DRV-1001');
      expect(repository.personalInfoCalls, 1);
    });

    test('should keep null email when API returns null email', () async {
      repository.personalInfoResult = Right(samplePersonalInfo(email: null));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(controller.info?.email, isNull);
    });

    test('should map NetworkFailure to noInternet phase', () async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.noInternet);
      expect(controller.errorMessage, isNotNull);
    });

    test('should map ServerFailure to error phase', () async {
      repository.personalInfoResult = const Left(ServerFailure('boom'));

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.error);
      expect(controller.errorMessage, 'boom');
    });

    test('should map UnauthorizedFailure to unauthorized phase', () async {
      repository.personalInfoResult = const Left(UnauthorizedFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.unauthorized);
    });

    test('should map NotFoundFailure to notFound phase', () async {
      repository.personalInfoResult = const Left(NotFoundFailure());

      await controller.load();

      expect(controller.phase, ProfileLoadPhase.notFound);
    });

    test('should ignore duplicate load while a request is in flight', () async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;

      final first = controller.load();
      final second = controller.load();
      gate.complete();
      await Future.wait([first, second]);

      expect(repository.personalInfoCalls, 1);
      expect(controller.phase, ProfileLoadPhase.loaded);
    });

    test('should ignore stale response when a newer load started', () async {
      repository.delay = const Duration(milliseconds: 80);
      final slow = controller.load();
      repository.personalInfoResult =
          Right(samplePersonalInfo(email: 'fresh@example.com'));
      repository.delay = Duration.zero;
      await controller.load();
      await slow;

      expect(controller.info?.email, 'fresh@example.com');
      expect(controller.phase, ProfileLoadPhase.loaded);
    });

    test('should reload when retry is called after network failure', () async {
      repository.personalInfoResult = const Left(NetworkFailure());
      await controller.load();
      repository.personalInfoResult = Right(samplePersonalInfo());

      await controller.retry();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(repository.personalInfoCalls, 2);
    });

    test('should reload when refresh is called after success', () async {
      await controller.load();

      await controller.refresh();

      expect(controller.phase, ProfileLoadPhase.loaded);
      expect(repository.personalInfoCalls, 2);
    });
  });
}
