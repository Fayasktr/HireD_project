import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/presentation/prompt/availability_action_store.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late AvailabilityActionStore store;

  setUp(() {
    store = AvailabilityActionStore();
  });

  test('should set needsAction when tomorrow is NOT_MARKED', () {
    store.syncFromTomorrow(
      TomorrowAvailability(
        forDate: day(2026, 11, 24),
        status: TomorrowAvailabilityStatus.notMarked,
      ),
    );

    expect(store.needsAction, isTrue);
  });

  test('should clear needsAction when tomorrow is YES', () {
    store.syncFromTomorrow(
      TomorrowAvailability(
        forDate: day(2026, 11, 24),
        status: TomorrowAvailabilityStatus.notMarked,
      ),
    );
    store.syncFromTomorrow(
      TomorrowAvailability(
        forDate: day(2026, 11, 24),
        status: TomorrowAvailabilityStatus.yes,
      ),
    );

    expect(store.needsAction, isFalse);
  });

  test('should keep needsAction after snooze', () {
    store.syncFromTomorrow(
      TomorrowAvailability(
        forDate: day(2026, 11, 24),
        status: TomorrowAvailabilityStatus.notMarked,
      ),
    );
    store.snoozeAutoPrompt(day(2026, 11, 24));

    expect(store.needsAction, isTrue);
    expect(store.isAutoPromptSnoozed(day(2026, 11, 24)), isTrue);
  });

  test('should bump calendar revision when answered', () {
    final before = store.calendarRevision;
    store.markAnswered();
    expect(store.calendarRevision, before + 1);
    expect(store.needsAction, isFalse);
  });
}
