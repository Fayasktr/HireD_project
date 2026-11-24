import 'dart:convert';

import 'package:driver_app/features/onboardings/data/datasources/office_zones_datasource.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  setUpAll(() {
    dotenv.loadFromString(
      envString: 'API_BASE_URL=http://localhost/api/v1',
    );
  });

  group('parseRegionsEnvelope', () {
    test('maps public regions items to office zones', () {
      final zones = parseRegionsEnvelope(MockOfficeZonesDataSource.mockResponse);

      expect(zones, hasLength(3));
      expect(zones.first.id, '11111111-1111-4111-8111-111111111111');
      expect(zones.first.name, 'Trivandrum');
      expect(zones.first.code, 'TVM');
    });

    test('ignores items without id or name', () {
      final zones = parseRegionsEnvelope({
        'data': {
          'items': [
            {'id': '', 'name': 'Missing id'},
            {'id': 'ok', 'name': ''},
            {'id': 'ok-2', 'name': 'Valid', 'code': 'VLD'},
          ],
        },
      });

      expect(zones, hasLength(1));
      expect(zones.single.name, 'Valid');
    });
  });

  group('RemoteOfficeZonesDataSource', () {
    test('GETs /regions and returns parsed items', () async {
      final client = MockClient((request) async {
        expect(request.url.path, endsWith('/regions'));
        expect(request.url.queryParameters['limit'], '100');
        return http.Response(
          jsonEncode(MockOfficeZonesDataSource.mockResponse),
          200,
          headers: {'content-type': 'application/json'},
        );
      });

      final zones =
          await RemoteOfficeZonesDataSource(client: client).getOfficeZones();

      expect(zones.map((z) => z.name), ['Trivandrum', 'Kochi', 'Hyderabad']);
    });
  });

  group('MockOfficeZonesDataSource', () {
    test('returns the fixture regions', () async {
      final zones = await MockOfficeZonesDataSource().getOfficeZones();
      expect(zones, hasLength(3));
    });
  });
}
