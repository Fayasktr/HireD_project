import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/usecases/create_concern.dart';
import 'package:driver_app/features/concern/domain/usecases/create_emergency_concern.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRepository repository;
  late ConcernFormController controller;

  setUp(() {
    repository = FakeConcernRepository();
    controller = ConcernFormController(
      trip: sampleTrip(status: TripStatus.assigned),
      type: ConcernType.preTrip,
      createConcern: CreateConcernUseCase(repository),
      createEmergency: CreateEmergencyConcernUseCase(repository),
    );
  });

  // Rule 1 + 2 — submit gate
  test(
    'should keep canSubmit false until reason and description are valid',
    () {
      expect(controller.canSubmit, isFalse);

      controller.selectReason('VEHICLE_ISSUE');
      expect(controller.canSubmit, isFalse);

      controller.updateDescription('Vehicle will not start at all.');
      expect(controller.canSubmit, isTrue);
    },
  );

  test('should keep canSubmit false when description is too short', () {
    controller.selectReason('VEHICLE_ISSUE');
    controller.updateDescription('too short');
    expect(controller.canSubmit, isFalse);
  });

  test('should expose selected reason after selectReason', () {
    controller.selectReason('SCHEDULE_CONFLICT');
    expect(controller.selectedReason, 'SCHEDULE_CONFLICT');
  });

  test('should expose description after updateDescription', () {
    controller.updateDescription('I have a family emergency today.');
    expect(controller.description, 'I have a family emergency today.');
  });

  test('should set isSubmitting while submit is in progress', () async {
    // Justification: Phase 2 omitted form fill + slow repo; submit only sets
    // isSubmitting after validation passes.
    controller.selectReason('VEHICLE_ISSUE');
    controller.updateDescription('Vehicle is not starting properly.');
    repository.createDelay = const Duration(milliseconds: 40);

    final future = controller.submit();
    expect(controller.isSubmitting, isTrue);
    await future;
    expect(controller.isSubmitting, isFalse);
  });

  test('should clear errorMessage on successful submit', () async {
    controller.selectReason('VEHICLE_ISSUE');
    controller.updateDescription('Vehicle is not starting properly.');

    final result = await controller.submit();

    expect(result.isRight(), isTrue);
    expect(controller.errorMessage, isNull);
  });

  test('should set errorMessage when submit fails', () async {
    // Justification: Phase 2 expected Left without injecting a failing use case.
    // Phase 3 injects NetworkFailure via the fake repository.
    repository.createResult = const Left(NetworkFailure());
    controller.selectReason('VEHICLE_ISSUE');
    controller.updateDescription('Vehicle is not starting properly.');

    final result = await controller.submit();

    expect(result.isLeft(), isTrue);
    expect(controller.errorMessage, isNotNull);
    expect(result.getLeft().toNullable(), isA<Failure>());
  });

  test('should ignore duplicate submit while already submitting', () async {
    controller.selectReason('VEHICLE_ISSUE');
    controller.updateDescription('Vehicle is not starting properly.');
    repository.createDelay = const Duration(milliseconds: 40);

    final first = controller.submit();
    final second = controller.submit();
    final results = await Future.wait([first, second]);

    final successes = results.where((r) => r.isRight()).length;
    expect(successes, lessThanOrEqualTo(1));
  });
}
