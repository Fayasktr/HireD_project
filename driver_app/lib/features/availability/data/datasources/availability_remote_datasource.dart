import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/availability/data/availability_api_endpoints.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/data/dto/leave_request_dto.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// Remote API for driver availability calendar and leave requests.
abstract class AvailabilityRemoteDataSource {
  Future<AvailabilityDto> fetchAvailability({required String accessToken});

  Future<LeaveRequestDto> confirmAvailability({
    required String accessToken,
    String? forDate,
  });

  Future<LeaveRequestDto> submitLeaveRequest({
    required String accessToken,
    String? forDate,
    String? reason,
  });
}

/// Real HTTP client for availability GET/PATCH and leave POST.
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
      path: AvailabilityApiEndpoints.availabilityApiEndpoint,
      token: accessToken,
      body: const {},
      fallbackMessage: 'Failed to load availability',
    );
    return AvailabilityDto.fromMap(_payload(decoded));
  }

  @override
  Future<LeaveRequestDto> confirmAvailability({
    required String accessToken,
    String? forDate,
  }) async {
    final decoded = await _sendJson(
      method: 'PATCH',
      path: AvailabilityApiEndpoints.availabilityApiEndpoint,
      token: accessToken,
      body: AvailabilityDto.confirmRequestMap(forDate: forDate),
      fallbackMessage: 'Failed to confirm availability',
    );
    return LeaveRequestDto.fromMap(_payload(decoded));
  }

  @override
  Future<LeaveRequestDto> submitLeaveRequest({
    required String accessToken,
    String? forDate,
    String? reason,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: AvailabilityApiEndpoints.leaveRequestsApiEndpoint,
      token: accessToken,
      body: AvailabilityDto.leaveRequestMap(forDate: forDate, reason: reason),
      fallbackMessage: 'Failed to submit leave request',
      successStatuses: const {200, 201},
    );
    return LeaveRequestDto.fromMap(_payload(decoded));
  }

  Future<Map<String, dynamic>> _sendJson({
    required String method,
    required String path,
    required String token,
    required Map<String, dynamic> body,
    required String fallbackMessage,
    Set<int> successStatuses = const {},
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

      final ok = successStatuses.isEmpty
          ? response.statusCode >= 200 && response.statusCode < 300
          : successStatuses.contains(response.statusCode);

      if (ok) {
        return decoded;
      }

      debugPrint(
        'Availability API error $method $path '
        'status=${response.statusCode} message=$message body=${response.body}',
      );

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
    } on FormatException catch (e) {
      debugPrint('Availability API invalid response $method $path: $e');
      throw const ServerException('Invalid response from server');
    } on SocketException catch (e) {
      debugPrint('Availability API network error $method $path: $e');
      throw const NetworkException();
    } on http.ClientException catch (e) {
      debugPrint('Availability API client error $method $path: $e');
      throw const NetworkException();
    } catch (e, stack) {
      debugPrint('Availability API unexpected error $method $path: $e');
      debugPrint('$stack');
      throw const NetworkException();
    }
  }

  Map<String, dynamic> _payload(Map<String, dynamic> decoded) {
    final data = decoded['data'];
    if (data is Map<String, dynamic>) return data;
    return decoded;
  }
}

/// In-memory stand-in for tests / offline demos.
class DummyAvailabilityRemoteDataSource
    implements AvailabilityRemoteDataSource {
  DummyAvailabilityRemoteDataSource({
    Map<String, dynamic>? initialJson,
  }) : _json = Map<String, dynamic>.from(
          initialJson ?? _defaultSeedJson,
        );

  Map<String, dynamic> _json;

  static const Map<String, dynamic> _defaultSeedJson = {
    'driverId': '11111111-1111-4111-8111-111111111111',
    'driverCode': 'DRV-101',
    'unavailableDates': ['2026-11-26'],
    'pendingLeaveDates': ['2026-11-25'],
    'rejectedLeaveDates': ['2026-11-27'],
    'tripAssignedDates': ['2026-11-24'],
    'tomorrow': {
      'forDate': '2026-11-24',
      'status': 'NOT_MARKED',
    },
  };

  @override
  Future<AvailabilityDto> fetchAvailability({
    required String accessToken,
  }) async {
    debugPrint(
      'Availability dummy GET '
      '${AvailabilityApiEndpoints.availabilityApiEndpoint}',
    );
    return AvailabilityDto.fromMap(Map<String, dynamic>.from(_json));
  }

  @override
  Future<LeaveRequestDto> confirmAvailability({
    required String accessToken,
    String? forDate,
  }) async {
    debugPrint(
      'Availability dummy PATCH '
      '${AvailabilityApiEndpoints.availabilityApiEndpoint}',
    );
    final date = forDate ??
        (_json['tomorrow'] as Map<String, dynamic>?)?['forDate']?.toString() ??
        '2026-11-24';
    _json = {
      ..._json,
      'tomorrow': {'forDate': date, 'status': 'YES'},
    };
    return LeaveRequestDto.fromMap({
      'id': '22222222-2222-4222-8222-222222222222',
      'driverId': _json['driverId'],
      'forDate': date,
      'responseStatus': 'YES',
      'requestStatus': 'APPROVED',
      'reason': null,
      'reviewedByAdminId': null,
      'reviewedAt': null,
      'reviewReason': null,
      'promptSentAt': '2026-11-23T12:30:00.000Z',
      'escalatedAt': null,
      'createdAt': '2026-11-23T12:30:00.000Z',
      'updatedAt': '2026-11-23T12:35:00.000Z',
    });
  }

  @override
  Future<LeaveRequestDto> submitLeaveRequest({
    required String accessToken,
    String? forDate,
    String? reason,
  }) async {
    debugPrint(
      'Availability dummy POST '
      '${AvailabilityApiEndpoints.leaveRequestsApiEndpoint}',
    );
    final date = forDate ??
        (_json['tomorrow'] as Map<String, dynamic>?)?['forDate']?.toString() ??
        '2026-11-24';
    final pending = List<String>.from(
      (_json['pendingLeaveDates'] as List?)?.map((e) => e.toString()) ??
          const [],
    );
    if (!pending.contains(date)) pending.add(date);
    _json = {
      ..._json,
      'pendingLeaveDates': pending,
      'tomorrow': {'forDate': date, 'status': 'LEAVE_PENDING'},
    };
    return LeaveRequestDto.fromMap({
      'id': '33333333-3333-4333-8333-333333333333',
      'driverId': _json['driverId'],
      'forDate': date,
      'responseStatus': 'NO',
      'requestStatus': 'PENDING',
      'reason': reason,
      'reviewedByAdminId': null,
      'reviewedAt': null,
      'reviewReason': null,
      'promptSentAt': '2026-11-23T12:30:00.000Z',
      'escalatedAt': null,
      'createdAt': '2026-11-23T12:36:00.000Z',
      'updatedAt': '2026-11-23T12:36:00.000Z',
    });
  }
}
