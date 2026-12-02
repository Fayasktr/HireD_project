import 'package:driver_app/features/trips/presentation/notifications/trip_push_event_store.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TripPushEventStore.notePushReceived', () {
    test('bumps the push-received revision and notifies listeners', () {
      final store = TripPushEventStore();
      var notifications = 0;
      store.addListener(() => notifications++);

      store.notePushReceived();
      store.notePushReceived();

      expect(store.pushReceivedRevision, 2);
      expect(notifications, 2);
      // list refresh is a separate signal
      expect(store.listRefreshRevision, 0);
    });

    test('reset clears the push-received revision', () {
      final store = TripPushEventStore();
      store.notePushReceived();

      store.reset();

      expect(store.pushReceivedRevision, 0);
    });
  });
}
