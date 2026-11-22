import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

AvailabilityController buildController(FakeAvailabilityRepository repository) {
  return AvailabilityController(
    getAvailability: GetAvailabilityUseCase(repository),
    confirmAvailability: ConfirmAvailabilityUseCase(repository),
    submitLeaveRequest: SubmitLeaveRequestUseCase(repository),
    now: () => kToday,
  );
}

void main() {
  late FakeAvailabilityRepository repository;
  late AvailabilityController controller;

  setUp(() {
    repository = FakeAvailabilityRepository();
    controller = buildController(repository);
  });

  tearDown(() {
    controller.dispose();
  });

  test('should expose ready status and date sets after a successful load',
      () async {
    await controller.load();

    expect(controller.status, AvailabilityLoadStatus.ready);
    expect(controller.errorMessage, isNull);
    expect(controller.unavailableDates, [day(2026, 11, 26)]);
    expect(controller.pendingLeaveDates, [day(2026, 11, 25)]);
    expect(controller.rejectedLeaveDates, [day(2026, 11, 27)]);
    expect(controller.tripAssignedDates, [day(2026, 11, 24)]);
    expect(controller.tomorrow?.status, TomorrowAvailabilityStatus.notMarked);
    expect(controller.needsTomorrowResponse, isTrue);
    expect(repository.getCallCount, 1);
  });

  test('should show an empty ready calendar when load fails', () async {
    repository.getResult = const Left(NetworkFailure('offline'));

    await controller.load();

    expect(controller.status, AvailabilityLoadStatus.ready);
    expect(controller.errorMessage, isNotEmpty);
    expect(controller.unavailableDates, isEmpty);
    expect(controller.needsTomorrowResponse, isFalse);
  });

  test('should keep calendar ready while refresh is in flight', () async {
    await controller.load();
    expect(controller.status, AvailabilityLoadStatus.ready);

    final gate = Completer<void>();
    repository.beforeGet = () => gate.future;

    final refresh = controller.refresh();
    await pumpEventQueue();
    expect(controller.status, AvailabilityLoadStatus.ready);

    gate.complete();
    await refresh;
    expect(controller.status, AvailabilityLoadStatus.ready);
  });

  test('should paint month cells with leave and trip flags', () async {
    await controller.load();

    final cells = controller.monthCells.whereType<dynamic>().toList();
    final unavailable = controller.monthCells.firstWhere(
      (c) => c?.date == day(2026, 11, 26),
    );
    final pending = controller.monthCells.firstWhere(
      (c) => c?.date == day(2026, 11, 25),
    );
    final rejected = controller.monthCells.firstWhere(
      (c) => c?.date == day(2026, 11, 27),
    );
    final trip = controller.monthCells.firstWhere(
      (c) => c?.date == day(2026, 11, 24),
    );

    expect(cells, isNotEmpty);
    expect(unavailable?.isUnavailable, isTrue);
    expect(pending?.isLeavePending, isTrue);
    expect(rejected?.isLeaveRejected, isTrue);
    expect(trip?.isTripAssigned, isTrue);
  });

  test('should confirm yes and refresh calendar state', () async {
    await controller.load();
    repository.getResult = Right(
      sampleSnapshot(tomorrowStatus: TomorrowAvailabilityStatus.yes),
    );

    final ok = await controller.confirmYes();

    expect(ok, isTrue);
    expect(repository.confirmCallCount, 1);
    expect(repository.lastConfirmForDate, day(2026, 11, 24));
    expect(controller.tomorrow?.status, TomorrowAvailabilityStatus.yes);
    expect(controller.needsTomorrowResponse, isFalse);
  });

  test('should submit leave and refresh calendar state', () async {
    await controller.load();
    repository.getResult = Right(
      sampleSnapshot(tomorrowStatus: TomorrowAvailabilityStatus.leavePending),
    );

    final ok = await controller.submitLeave(reason: 'Family medical appointment');

    expect(ok, isTrue);
    expect(repository.leaveCallCount, 1);
    expect(repository.lastLeaveReason, 'Family medical appointment');
    expect(
      controller.tomorrow?.status,
      TomorrowAvailabilityStatus.leavePending,
    );
  });

  test('should keep previous state and expose error when confirm fails',
      () async {
    await controller.load();
    repository.confirmResult = const Left(NetworkFailure('offline'));

    final ok = await controller.confirmYes();

    expect(ok, isFalse);
    expect(controller.errorMessage, isNotEmpty);
    expect(controller.needsTomorrowResponse, isTrue);
  });

  test('should change the visible month when navigating', () async {
    await controller.load();
    final label = controller.monthLabel;

    controller.showNextMonth();
    expect(controller.monthLabel, isNot(label));

    controller.showPreviousMonth();
    expect(controller.monthLabel, label);
  });
}
