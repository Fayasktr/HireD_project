import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/availability/data/availability_api_endpoints.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// Remote API for driver unavailability.
abstract class AvailabilityRemoteDataSource {
  Future<AvailabilityDto> fetchAvailability({required String accessToken});

  Future<AvailabilityDto> saveUnavailableDates({
    required String accessToken,
    required List<String> unavailableDates,
  });
}

/// Real HTTP client for `GET` / `PUT /driver/availability`.
class AvailabilityRemoteDataSourceImpl implements AvailabilityRemoteDataSource {
  AvailabilityRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<AvailabilityDto> fetchAvailability({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: AvailabilityApiEndpoints.getAvailabilityApiEndpoint,
      token: accessToken,
      body: const {},
      fallbackMessage: 'Failed to load availability',
    );
    return AvailabilityDto.fromMap(_payload(decoded));
  }

  @override
  Future<AvailabilityDto> saveUnavailableDates({
    required String accessToken,
    required List<String> unavailableDates,
  }) async {
    final requestBody = AvailabilityDto.saveRequestMap(
      unavailableDates: unavailableDates,
    );
    final decoded = await _sendJson(
      method: 'PUT',
      path: AvailabilityApiEndpoints.saveAvailabilityApiEndpoint,
      token: accessToken,
      body: requestBody,
      fallbackMessage: 'Failed to save availability',
    );

    final map = _payload(decoded);
    if (map.containsKey('unavailableDates')) {
      return AvailabilityDto.fromMap(map);
    }

    // Some success responses omit the body; echo the replaced list.
    return AvailabilityDto.fromMap({
      ...map,
      'unavailableDates': unavailableDates,
    });
  }

  Future<Map<String, dynamic>> _sendJson({
    required String method,
    required String path,
    required String token,
    required Map<String, dynamic> body,
    required String fallbackMessage,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

    try {
      final request = http.Request(method, uri)
        ..headers.addAll({
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        });
      if (method != 'GET') {
        request.body = jsonEncode(body);
      }

      final streamed = await _client.send(request);
      final response = await http.Response.fromStream(streamed);

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};
      final message = decoded['message'] as String? ?? fallbackMessage;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 400 || response.statusCode == 422) {
        throw ServerException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on ServerException {
      rethrow;
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } on SocketException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } catch (_) {
      throw const NetworkException();
    }
  }

  /// Prefer envelope `data` when present; otherwise use the root object.
  Map<String, dynamic> _payload(Map<String, dynamic> decoded) {
    final data = decoded['data'];
    if (data is Map<String, dynamic>) return data;
    return decoded;
  }
}

/// In-memory stand-in for tests / offline demos (same JSON wire shape).
class DummyAvailabilityRemoteDataSource
    implements AvailabilityRemoteDataSource {
  DummyAvailabilityRemoteDataSource({
    Map<String, dynamic>? initialJson,
  }) : _json = Map<String, dynamic>.from(
          initialJson ?? _defaultSeedJson,
        );

  Map<String, dynamic> _json;

  static const Map<String, dynamic> _defaultSeedJson = {
    'driverId': 'DRV-001',
    'unavailableDates': [
      '2026-10-14',
      '2026-10-15',
      '2026-10-21',
    ],
    'tripAssignedDates': [
      '2026-10-03',
      '2026-10-05',
    ],
  };

  @override
  Future<AvailabilityDto> fetchAvailability({
    required String accessToken,
  }) async {
    debugPrint(
      'Availability dummy GET '
      '${AvailabilityApiEndpoints.getAvailabilityApiEndpoint}',
    );
    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }

  @override
  Future<AvailabilityDto> saveUnavailableDates({
    required String accessToken,
    required List<String> unavailableDates,
  }) async {
    debugPrint(
      'Availability dummy PUT '
      '${AvailabilityApiEndpoints.saveAvailabilityApiEndpoint}',
    );

    final requestBody = AvailabilityDto.saveRequestMap(
      unavailableDates: unavailableDates,
    );

    final updated = Map<String, dynamic>.from(_json)
      ..['unavailableDates'] =
          List<String>.from(requestBody['unavailableDates'] as List);

    _json = updated;
    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }
}
