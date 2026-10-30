import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_filter.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_list_sections.dart';
import 'package:driver_app/features/trips/presentation/view_models/trips_body_state.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

Trip _trip(String id, TripStatus status, {bool today = false}) =>
    sampleTrip(id: id, status: status).copyWith(isToday: today);

void main() {
  final trips = [
    _trip('ongoing', TripStatus.ongoing, today: true),
    _trip('today', TripStatus.assigned, today: true),
    _trip('later', TripStatus.assigned),
    _trip('closed', TripStatus.closed, today: true),
  ];

  group('TripListSections.visible', () {
    test('should hide closed trips under every filter', () {
      for (final filter in TripFilter.values) {
        final ids = TripListSections.visible(trips, filter).map((t) => t.id);
        expect(ids, isNot(contains('closed')), reason: filter.name);
      }
    });

    test('should apply each filter to open trips', () {
      List<String> ids(TripFilter f) =>
          TripListSections.visible(trips, f).map((t) => t.id).toList();

      expect(ids(TripFilter.all), ['ongoing', 'today', 'later']);
      expect(ids(TripFilter.today), ['ongoing', 'today']);
      expect(ids(TripFilter.upcoming), ['later']);
      expect(ids(TripFilter.ongoing), ['ongoing']);
      expect(ids(TripFilter.completed), isEmpty);
    });
  });

  group('TripListSections.from', () {
    test('should group trips into ongoing, today and upcoming', () {
      final sections = TripListSections.from(trips, TripFilter.all);

      expect(sections.ongoing.map((t) => t.id), ['ongoing']);
      expect(sections.today.map((t) => t.id), ['today']);
      expect(sections.upcoming.map((t) => t.id), ['later']);
      expect(sections.total, 3);
      expect(sections.isEmpty, isFalse);
    });

    test('should be empty when the filter matches nothing', () {
      final sections = TripListSections.from(trips, TripFilter.completed);

      expect(sections.isEmpty, isTrue);
      expect(sections.total, 0);
    });
  });

  test('counts should reflect the trips behind every chip', () {
    final counts = TripListSections.counts(trips);

    expect(counts[TripFilter.all], 3);
    expect(counts[TripFilter.today], 2);
    expect(counts[TripFilter.upcoming], 1);
    expect(counts[TripFilter.ongoing], 1);
    expect(counts[TripFilter.completed], 0);
  });

  group('TripsBodyResolver', () {
    TripsBodyState resolve({
      bool isLoading = false,
      bool bootstrapped = true,
      String? errorMessage,
      bool hasAnyTrips = true,
      bool hasVisibleTrips = true,
    }) =>
        TripsBodyResolver.resolve(
          isLoading: isLoading,
          bootstrapped: bootstrapped,
          errorMessage: errorMessage,
          hasAnyTrips: hasAnyTrips,
          hasVisibleTrips: hasVisibleTrips,
        );

    test('should show loading only before the first load completes', () {
      expect(
        resolve(isLoading: true, bootstrapped: false),
        TripsBodyState.loading,
      );
      expect(resolve(isLoading: true), TripsBodyState.content);
    });

    test('should show error only when there is nothing cached', () {
      expect(
        resolve(errorMessage: 'x', hasAnyTrips: false, hasVisibleTrips: false),
        TripsBodyState.error,
      );
      expect(resolve(errorMessage: 'x'), TripsBodyState.content);
    });

    test('should show empty when the filter hides every trip', () {
      expect(resolve(hasVisibleTrips: false), TripsBodyState.empty);
    });

    test('should flag a stale banner when refresh fails with cached trips', () {
      expect(
        TripsBodyResolver.showsStaleBanner(
          errorMessage: 'x',
          hasAnyTrips: true,
          isLoading: false,
        ),
        isTrue,
      );
      expect(
        TripsBodyResolver.showsStaleBanner(
          errorMessage: 'x',
          hasAnyTrips: false,
          isLoading: false,
        ),
        isFalse,
      );
      expect(
        TripsBodyResolver.showsStaleBanner(
          errorMessage: null,
          hasAnyTrips: true,
          isLoading: false,
        ),
        isFalse,
      );
    });

    test('errorKind should classify failures', () {
      expect(
        TripsBodyResolver.errorKind(const NetworkFailure()),
        TripsErrorKind.noInternet,
      );
      expect(
        TripsBodyResolver.errorKind(const UnauthorizedFailure()),
        TripsErrorKind.unauthorized,
      );
      expect(
        TripsBodyResolver.errorKind(const ServerFailure()),
        TripsErrorKind.generic,
      );
      expect(TripsBodyResolver.errorKind(null), TripsErrorKind.generic);
    });
  });
}
