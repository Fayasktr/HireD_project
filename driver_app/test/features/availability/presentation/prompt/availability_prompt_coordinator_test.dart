import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_prompt_coordinator.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late AvailabilityActionStore actionStore;
  late AvailabilityPromptCoordinator coordinator;
  late List<TomorrowAvailability> shownPrompts;
  late int refreshCalls;

  setUp(() {
    repository = FakeAvailabilityRepository();
    actionStore = AvailabilityActionStore();
    shownPrompts = [];
    refreshCalls = 0;
    coordinator = AvailabilityPromptCoordinator(
      getAvailability: GetAvailabilityUseCase(repository),
      actionStore: actionStore,
      showPrompt: (tomorrow) async {
        shownPrompts.add(tomorrow);
      },
      onCalendarShouldRefresh: () {
        refreshCalls++;
      },
    );
  });

  tearDown(() {
    coordinator.dispose();
  });

  test('should show prompt when tomorrow is NOT_MARKED', () async {
    await coordinator.considerShowingPrompt();

    expect(shownPrompts, hasLength(1));
    expect(shownPrompts.first.status, TomorrowAvailabilityStatus.notMarked);
    expect(shownPrompts.first.forDate, day(2026, 11, 24));
    expect(actionStore.needsAction, isTrue);
  });

  test('should skip auto prompt when snoozed for that date', () async {
    actionStore.snoozeAutoPrompt(day(2026, 11, 24));

    await coordinator.considerShowingPrompt();

    expect(shownPrompts, isEmpty);
    expect(actionStore.needsAction, isTrue);
  });

  test('should not show prompt when tomorrow is already YES', () async {
    repository.getResult = Right(
      sampleSnapshot(tomorrowStatus: TomorrowAvailabilityStatus.yes),
    );

    await coordinator.considerShowingPrompt();

    expect(shownPrompts, isEmpty);
  });

  test('should not show a second prompt while one is already visible', () async {
    coordinator = AvailabilityPromptCoordinator(
      getAvailability: GetAvailabilityUseCase(repository),
      showPrompt: (tomorrow) async {
        shownPrompts.add(tomorrow);
        await Future<void>.delayed(const Duration(milliseconds: 20));
      },
      onCalendarShouldRefresh: () {},
    );

    final first = coordinator.considerShowingPrompt();
    final second = coordinator.considerShowingPrompt();
    await Future.wait([first, second]);

    expect(shownPrompts, hasLength(1));
  });

  test('should show prompt for DAILY_AVAILABILITY_PROMPT notification',
      () async {
    await coordinator.handleNotificationType(
      'DAILY_AVAILABILITY_PROMPT',
      data: {'forDate': '2026-11-24', 'currentStatus': 'NOT_MARKED'},
    );

    expect(shownPrompts, hasLength(1));
  });

  test('should refresh calendar for LEAVE_APPROVED without showing prompt',
      () async {
    await coordinator.handleNotificationType('LEAVE_APPROVED');

    expect(shownPrompts, isEmpty);
    expect(refreshCalls, 1);
  });

  test('should refresh calendar for LEAVE_REJECTED without showing prompt',
      () async {
    await coordinator.handleNotificationType('LEAVE_REJECTED');

    expect(shownPrompts, isEmpty);
    expect(refreshCalls, 1);
  });

  test('should ignore unknown notification types', () async {
    await coordinator.handleNotificationType('TRIP_ASSIGNED');

    expect(shownPrompts, isEmpty);
    expect(refreshCalls, 0);
  });
}
