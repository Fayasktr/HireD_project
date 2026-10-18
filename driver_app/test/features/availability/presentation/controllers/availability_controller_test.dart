import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/controllers/availability_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

AvailabilityController buildController(FakeAvailabilityRepository repository) {
  return AvailabilityController(
    getAvailability: GetAvailabilityUseCase(repository),
    saveAvailability: SaveAvailabilityUseCase(repository),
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

  test('should expose ready status and saved dates after a successful load',
      () async {
    await controller.load();

    expect(controller.status, AvailabilityLoadStatus.ready);
    expect(controller.errorMessage, isNull);
    expect(controller.selectedDates, [day(2026, 10, 14), day(2026, 10, 15)]);
    expect(controller.hasUnsavedChanges, isFalse);
    expect(repository.getCallCount, 1);
  });

  test('should show an empty ready calendar when load fails', () async {
    repository.getResult = const Left(NetworkFailure('offline'));

    await controller.load();

    expect(controller.status, AvailabilityLoadStatus.ready);
    expect(controller.errorMessage, isNotEmpty);
    expect(controller.selectedDates, isEmpty);
    expect(controller.hasUnsavedChanges, isFalse);
  });

  test('should reload data after a previous failed load', () async {
    repository.getResult = const Left(ServerFailure());
    await controller.load();
    expect(controller.selectedDates, isEmpty);

    repository.getResult = null;
    await controller.refresh();

    expect(controller.status, AvailabilityLoadStatus.ready);
    expect(controller.errorMessage, isNull);
    expect(controller.selectedDates, [day(2026, 10, 14), day(2026, 10, 15)]);
    expect(repository.getCallCount, 2);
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

  test('should mark hasUnsavedChanges when a new date is selected', () async {
    await controller.load();

    controller.toggleDay(day(2026, 10, 18));

    expect(controller.selectedDates, contains(day(2026, 10, 18)));
    expect(controller.pendingDates, contains(day(2026, 10, 18)));
    expect(controller.hasUnsavedChanges, isTrue);
    expect(repository.saveCallCount, 0);
  });

  test('should not select today or a past date', () async {
    await controller.load();
    final before = List<DateTime>.from(controller.selectedDates);

    controller.toggleDay(kToday);
    controller.toggleDay(day(2026, 10, 1));

    expect(controller.selectedDates, before);
    expect(controller.hasUnsavedChanges, isFalse);
  });

  test('should not select a trip-assigned date', () async {
    await controller.load();
    final before = List<DateTime>.from(controller.selectedDates);

    controller.toggleDay(day(2026, 10, 5));

    expect(controller.selectedDates, before);
  });

  test('should allow selecting multiple unrelated dates in the draft', () async {
    await controller.load();

    controller.toggleDay(day(2026, 10, 18));
    controller.toggleDay(day(2026, 10, 27));

    expect(controller.selectedDates, containsAll([
      day(2026, 10, 14),
      day(2026, 10, 15),
      day(2026, 10, 18),
      day(2026, 10, 27),
    ]));
  });

  test('should remove a date from the draft when toggled again', () async {
    await controller.load();

    controller.toggleDay(day(2026, 10, 14));

    expect(controller.selectedDates, isNot(contains(day(2026, 10, 14))));
    expect(controller.hasUnsavedChanges, isTrue);
  });

  test('should remove a pending date when removeDate is called', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));

    controller.removeDate(day(2026, 10, 18));

    expect(controller.pendingDates, isNot(contains(day(2026, 10, 18))));
  });

  test('should restore the last saved dates when discard is called', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));
    controller.toggleDay(day(2026, 10, 14));

    controller.discard();

    expect(controller.selectedDates, [day(2026, 10, 14), day(2026, 10, 15)]);
    expect(controller.hasUnsavedChanges, isFalse);
    expect(controller.pendingDates, isEmpty);
  });

  test('should hide past unavailable dates after load', () async {
    repository.getResult = Right(
      AvailabilityCalendarSnapshot(
        availability: DriverAvailability(
          driverId: 'DRV-001',
          unavailableDates: [
            day(2026, 9, 28),
            day(2026, 10, 1),
            day(2026, 10, 3),
            day(2026, 10, 14),
          ],
        ),
        tripAssignedDates: const [],
      ),
    );

    await controller.load();

    expect(controller.selectedDates, [day(2026, 10, 3), day(2026, 10, 14)]);
    expect(controller.selectedDates, isNot(contains(day(2026, 9, 28))));
    expect(controller.selectedDates, isNot(contains(day(2026, 10, 1))));
  });

  test('should send the full unavailable list on save', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));
    controller.toggleDay(day(2026, 11, 1));

    await controller.save();

    expect(repository.saveCallCount, 1);
    expect(repository.lastSavedDates, [
      day(2026, 10, 14),
      day(2026, 10, 15),
      day(2026, 10, 18),
      day(2026, 11, 1),
    ]);
    expect(controller.hasUnsavedChanges, isFalse);
    expect(controller.isSaving, isFalse);
  });

  test('should omit a deselected date from the replace payload', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 15));
    controller.toggleDay(day(2026, 11, 7));

    await controller.save();

    expect(repository.lastSavedDates, [
      day(2026, 10, 14),
      day(2026, 11, 7),
    ]);
    expect(controller.selectedDates, [
      day(2026, 10, 14),
      day(2026, 11, 7),
    ]);
  });

  test('should keep the draft and expose error when save fails', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));
    repository.saveResult = const Left(NetworkFailure('offline'));

    await controller.save();

    expect(controller.hasUnsavedChanges, isTrue);
    expect(controller.selectedDates, contains(day(2026, 10, 18)));
    expect(controller.errorMessage, isNotEmpty);
  });

  test('should update saved state only after a successful save response',
      () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));
    repository.saveResult = Right(
      DriverAvailability(
        driverId: 'DRV-001',
        unavailableDates: [
          day(2026, 10, 14),
          day(2026, 10, 15),
          day(2026, 10, 18),
        ],
      ),
    );

    await controller.save();

    expect(controller.selectedDates, [
      day(2026, 10, 14),
      day(2026, 10, 15),
      day(2026, 10, 18),
    ]);
    expect(controller.hasUnsavedChanges, isFalse);
    expect(controller.pendingDates, isEmpty);
  });

  test('should send only one save when save is tapped twice quickly', () async {
    await controller.load();
    controller.toggleDay(day(2026, 10, 18));

    final first = controller.save();
    final second = controller.save();
    await Future.wait([first, second]);

    expect(repository.saveCallCount, 1);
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
