import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/history_empty_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/history_error_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/history_list_row.dart';
import 'package:driver_app/features/history/presentation/view_models/history_period_option.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fixtures.dart';

void main() {
  group('HistoryListRow.fromTrips', () {
    test('should put a date header only on the first trip of each day', () {
      final now = DateTime(2026, 10, 10, 12);
      final rows = HistoryListRow.fromTrips(
        [
          historyTrip(id: 'a', endedAt: DateTime(2026, 10, 10, 9)),
          historyTrip(id: 'b', endedAt: DateTime(2026, 10, 10, 8)),
          historyTrip(id: 'c', endedAt: DateTime(2026, 10, 9, 20)),
        ],
        now: now,
      );

      expect(rows.map((r) => r.trip.id), ['a', 'b', 'c']);
      expect(rows[0].dateHeader, startsWith('Today'));
      expect(rows[1].dateHeader, isNull);
      expect(rows[2].dateHeader, startsWith('Yesterday'));
    });

    test('should return no rows for no trips', () {
      expect(HistoryListRow.fromTrips(const []), isEmpty);
    });
  });

  group('HistoryPeriodOption', () {
    test('should build this month, last month, two months and all time', () {
      final options = HistoryPeriodOption.buildOptions(DateTime(2026, 10, 15));

      expect(options.map((o) => o.label), [
        HistoryStrings.periodThisMonth,
        HistoryStrings.periodLastMonth,
        'August 2026',
        'July 2026',
        HistoryStrings.periodAllTime,
      ]);
    });

    test('should map options to domain periods', () {
      final options = HistoryPeriodOption.buildOptions(DateTime(2026, 1, 15));

      expect(options[0].toDomain(), HistoryPeriod.thisMonth);
      expect(options[1].toDomain(), HistoryPeriod.lastMonth);
      expect(options[2].label, 'November 2025');
      final month = options[2].toDomain();
      expect(month, isA<MonthPeriod>());
      expect((month as MonthPeriod).year, 2025);
      expect(month.month, 11);
      expect(options.last.toDomain(), HistoryPeriod.allTime);
    });
  });

  group('HistoryEmptyPresentation', () {
    test('should explain a truly empty history without clear action', () {
      final p = HistoryEmptyPresentation.from(
        filter: HistoryFilter.all,
        isDefaultPeriod: true,
        periodLabel: HistoryStrings.periodThisMonth,
      );

      expect(p.title, HistoryStrings.emptyAllTitle);
      expect(p.canClearFilters, isFalse);
    });

    test('should name the period when a non-default period is empty', () {
      final p = HistoryEmptyPresentation.from(
        filter: HistoryFilter.all,
        isDefaultPeriod: false,
        periodLabel: 'July 2026',
      );

      expect(p.title, 'No trips in july 2026');
      expect(p.canClearFilters, isTrue);
    });

    test('should offer clearing for filtered-empty lists', () {
      for (final filter in [HistoryFilter.completed, HistoryFilter.issues]) {
        final p = HistoryEmptyPresentation.from(
          filter: filter,
          isDefaultPeriod: true,
          periodLabel: HistoryStrings.periodThisMonth,
        );
        expect(p.canClearFilters, isTrue, reason: filter.name);
      }
    });
  });

  group('HistoryErrorPresentation', () {
    test('should classify failures', () {
      expect(
        HistoryErrorPresentation.kindOf(const NetworkFailure()),
        HistoryErrorKind.noInternet,
      );
      expect(
        HistoryErrorPresentation.kindOf(const UnauthorizedFailure()),
        HistoryErrorKind.unauthorized,
      );
      expect(
        HistoryErrorPresentation.kindOf(const NotFoundFailure()),
        HistoryErrorKind.notFound,
      );
      expect(
        HistoryErrorPresentation.kindOf(const ServerFailure()),
        HistoryErrorKind.generic,
      );
      expect(HistoryErrorPresentation.kindOf(null), HistoryErrorKind.generic);
    });

    test('list copy should say offline for network failures', () {
      final p = HistoryErrorPresentation.forList(const NetworkFailure());

      expect(p.title, HistoryStrings.errorNoInternet);
      expect(p.body, HistoryStrings.listErrorBody);
    });

    test('list copy should prefer the server message for other failures', () {
      final p = HistoryErrorPresentation.forList(const ServerFailure('Boom'));

      expect(p.title, HistoryStrings.listErrorTitle);
      expect(p.body, 'Boom');
    });

    test('details copy should have a dedicated not-found message', () {
      final p = HistoryErrorPresentation.forDetails(const NotFoundFailure());

      expect(p.title, HistoryStrings.notFoundTitle);
      expect(p.body, HistoryStrings.notFoundBody);
    });

    test('details copy should explain an expired session', () {
      final p = HistoryErrorPresentation.forDetails(const UnauthorizedFailure());

      expect(p.title, HistoryStrings.detailsErrorUnauthorizedTitle);
    });
  });
}
