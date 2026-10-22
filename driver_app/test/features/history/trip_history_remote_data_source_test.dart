import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/history/data/datasources/trip_history_remote_data_source.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  setUpAll(() {
    dotenv.loadFromString(
      envString: 'API_BASE_URL=https://api.test/api/v1',
    );
  });

  group('TripHistoryRemoteDataSourceImpl getHistory', () {
    test('should parse page and send filter cursor limit query params',
        () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'items': [
              {
                'id': '1d52b7b5-4595-47b2-a31d-4b53f2503e89',
                'trip_code': 'HD-1024',
                'outcome': 'completed',
                'scheduled_at': '2026-10-03T05:00:00.000Z',
                'ended_at': '2026-10-03T05:56:00.000Z',
                'pickup': 'Marine Drive, Ernakulam',
                'destination': 'Infopark, Kakkanad',
                'company_name': 'Sharma Travels',
                'distance_km': 14,
                'payout': {
                  'amount': 855,
                  'status': 'credited',
                  'credited_at': '2026-10-03T05:56:00.000Z',
                },
                'issue': null,
              },
            ],
            'next_cursor': 'next-page',
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      final page = await ds.getHistory(
        accessToken: 'token-1',
        filter: HistoryFilter.completed,
        period: HistoryPeriod.allTime,
        cursor: 'prev-cursor',
        limit: 20,
      );

      expect(page.items, hasLength(1));
      expect(page.items.single.tripCode, 'HD-1024');
      expect(page.nextCursor, 'next-page');
      expect(captured!.url.path, endsWith('/drivers/me/trips/history'));
      expect(captured!.url.queryParameters['filter'], 'completed');
      expect(captured!.url.queryParameters['cursor'], 'prev-cursor');
      expect(captured!.url.queryParameters['limit'], '20');
      expect(captured!.headers['Authorization'], 'Bearer token-1');
    });

    test('should include from and to for thisMonth period', () async {
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({'items': <Object>[], 'next_cursor': null}),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      await ds.getHistory(
        accessToken: 'token-1',
        filter: HistoryFilter.all,
        period: HistoryPeriod.thisMonth,
      );

      expect(captured!.url.queryParameters.containsKey('from'), isTrue);
      expect(captured!.url.queryParameters.containsKey('to'), isTrue);
    });

    test('should throw UnauthorizedException on 401', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Session expired'}),
          401,
          headers: {'content-type': 'application/json'},
        ),
      );

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      expect(
        () => ds.getHistory(
          accessToken: 'bad',
          filter: HistoryFilter.all,
          period: HistoryPeriod.allTime,
        ),
        throwsA(isA<UnauthorizedException>()),
      );
    });

    test('should throw ServerException on 400', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Invalid date range'}),
          400,
          headers: {'content-type': 'application/json'},
        ),
      );

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      expect(
        () => ds.getHistory(
          accessToken: 'token',
          filter: HistoryFilter.all,
          period: HistoryPeriod.allTime,
        ),
        throwsA(
          isA<ServerException>().having(
            (e) => e.message,
            'message',
            'Invalid date range',
          ),
        ),
      );
    });

    test('should throw NetworkException on SocketException', () async {
      final client = MockClient((_) async {
        throw const SocketException('Failed host lookup');
      });

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      expect(
        () => ds.getHistory(
          accessToken: 'token',
          filter: HistoryFilter.all,
          period: HistoryPeriod.allTime,
        ),
        throwsA(isA<NetworkException>()),
      );
    });
  });

  group('TripHistoryRemoteDataSourceImpl getDetails', () {
    test('should parse details payload on 200', () async {
      const tripId = '1d52b7b5-4595-47b2-a31d-4b53f2503e89';
      http.Request? captured;
      final client = MockClient((request) async {
        captured = request;
        return http.Response(
          jsonEncode({
            'id': tripId,
            'trip_code': 'HD-1024',
            'outcome': 'completed',
            'scheduled_at': '2026-10-03T05:00:00.000Z',
            'started_at': '2026-10-03T05:20:00.000Z',
            'ended_at': '2026-10-03T05:56:00.000Z',
            'closed_by': 'driver',
            'pickup': 'Marine Drive, Ernakulam',
            'destination': 'Infopark, Kakkanad',
            'company_name': 'Sharma Travels',
            'distance_km': 14,
            'expenses': <Object>[],
            'total_expenses': 0,
            'fare': null,
            'driver_rate_percent': null,
            'payout': {
              'amount': 855,
              'status': 'credited',
              'credited_at': '2026-10-03T05:56:00.000Z',
            },
            'issue': null,
            'closure_note': null,
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      final details = await ds.getDetails(
        accessToken: 'token-1',
        tripId: tripId,
      );

      expect(details.id, tripId);
      expect(details.tripCode, 'HD-1024');
      expect(details.payout?.amountRupees, 855);
      expect(
        captured!.url.path,
        endsWith('/drivers/me/trips/$tripId/history-details'),
      );
    });

    test('should throw NotFoundException on 404', () async {
      final client = MockClient(
        (_) async => http.Response(
          jsonEncode({'message': 'Trip not found'}),
          404,
          headers: {'content-type': 'application/json'},
        ),
      );

      final ds = TripHistoryRemoteDataSourceImpl(client: client);
      expect(
        () => ds.getDetails(accessToken: 'token', tripId: 'missing'),
        throwsA(isA<NotFoundException>()),
      );
    });
  });
}
