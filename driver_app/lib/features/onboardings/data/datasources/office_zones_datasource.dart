import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:http/http.dart' as http;

/// Loads HireD operating regions for the onboarding / profile dropdown.
abstract class OfficeZonesDataSource {
  Future<List<HiredOfficeZone>> getOfficeZones();
}

List<HiredOfficeZone> parseRegionsEnvelope(Map<String, dynamic> body) {
  final data = body['data'];
  if (data is! Map) return const <HiredOfficeZone>[];
  final items = data['items'];
  if (items is! List) return const <HiredOfficeZone>[];

  return items
      .whereType<Map>()
      .map((raw) => HiredOfficeZone.fromJson(Map<String, dynamic>.from(raw)))
      .where((z) => z.id.isNotEmpty && z.name.isNotEmpty)
      .toList(growable: false);
}

/// `GET /api/v1/regions` — public active regions from the `regions` table.
class RemoteOfficeZonesDataSource implements OfficeZonesDataSource {
  RemoteOfficeZonesDataSource({http.Client? client})
    : _client = client ?? http.Client();

  final http.Client _client;

  /// Enough for the current region catalog; public API max is 100.
  static const int _pageLimit = 100;

  @override
  Future<List<HiredOfficeZone>> getOfficeZones() async {
    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.regions}')
        .replace(
          queryParameters: {
            'page': '1',
            'limit': '$_pageLimit',
          },
        );

    try {
      final response = await _client.get(
        uri,
        headers: const {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      );

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body)
          : <String, dynamic>{};
      if (decoded is! Map) {
        throw const ServerException('Invalid response from server');
      }
      final body = Map<String, dynamic>.from(decoded);

      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw ServerException(
          _messageFrom(body, 'Failed to load operating regions'),
        );
      }

      return parseRegionsEnvelope(body);
    } on ServerException {
      rethrow;
    } on SocketException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } catch (_) {
      throw const NetworkException();
    }
  }

  String _messageFrom(Map<String, dynamic> decoded, String fallback) {
    final error = decoded['error'];
    if (error is Map) {
      final nested = error['message'];
      if (nested is String && nested.isNotEmpty) return nested;
    }
    final topLevel = decoded['message'];
    if (topLevel is String && topLevel.isNotEmpty) return topLevel;
    return fallback;
  }
}

/// In-memory mock for widget / unit tests.
class MockOfficeZonesDataSource implements OfficeZonesDataSource {
  /// Simulated public regions envelope.
  static const Map<String, dynamic> mockResponse = {
    'success': true,
    'statusCode': 200,
    'message': 'Regions retrieved successfully.',
    'data': {
      'items': [
        {
          'id': '11111111-1111-4111-8111-111111111111',
          'name': 'Trivandrum',
          'code': 'TVM',
        },
        {
          'id': '22222222-2222-4222-8222-222222222222',
          'name': 'Kochi',
          'code': 'KCH',
        },
        {
          'id': '33333333-3333-4333-8333-333333333333',
          'name': 'Hyderabad',
          'code': 'HYD',
        },
      ],
      'page': 1,
      'limit': 100,
      'total': 3,
    },
  };

  @override
  Future<List<HiredOfficeZone>> getOfficeZones() async {
    await Future<void>.delayed(Duration.zero);
    return parseRegionsEnvelope(mockResponse);
  }
}
