import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';

/// Loads HireD office cities for the operating-location dropdown.
///
/// Zone list is mocked until a real offices API ships. Parse shape matches a
/// typical envelope so swapping to HTTP later is a one-file change.
abstract class OfficeZonesDataSource {
  Future<List<HiredOfficeZone>> getOfficeZones();
}

/// In-memory mock of `GET` office zones.
class MockOfficeZonesDataSource implements OfficeZonesDataSource {
  /// Simulated API JSON envelope — not hardcoded in the UI layer.
  static const Map<String, dynamic> mockResponse = {
    'success': true,
    'statusCode': 200,
    'message': 'Office zones retrieved',
    'data': {
      'zones': [
        {
          'id': 'trivandrum',
          'name': 'Trivandrum',
          'pincode': '695001',
        },
        {
          'id': 'kochi',
          'name': 'Kochi',
          'pincode': '682001',
        },
        {
          'id': 'hyderabad',
          'name': 'Hyderabad',
          'pincode': '500001',
        },
      ],
    },
  };

  @override
  Future<List<HiredOfficeZone>> getOfficeZones() async {
    // Yield so callers treat this like a remote fetch.
    await Future<void>.delayed(Duration.zero);

    final data = mockResponse['data'];
    if (data is! Map<String, dynamic>) {
      return const <HiredOfficeZone>[];
    }
    final zones = data['zones'];
    if (zones is! List) {
      return const <HiredOfficeZone>[];
    }

    return zones
        .whereType<Map>()
        .map((raw) => HiredOfficeZone.fromJson(Map<String, dynamic>.from(raw)))
        .where((z) => z.id.isNotEmpty && z.name.isNotEmpty)
        .toList(growable: false);
  }
}
