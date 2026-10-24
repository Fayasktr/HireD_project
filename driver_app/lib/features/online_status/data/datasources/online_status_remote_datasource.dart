import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/online_status/data/online_status_api_endpoints.dart';
import 'package:driver_app/features/online_status/domain/entities/driver_online_status.dart';
import 'package:http/http.dart' as http;

/// Remote API for driver online / offline presence.
abstract class OnlineStatusRemoteDataSource {
  Future<DriverOnlineStatus> fetchOnlineStatus({required String accessToken});

  Future<DriverOnlineStatus> updateOnlineStatus({
    required String accessToken,
    required bool isOnline,
  });
}

class OnlineStatusRemoteDataSourceImpl implements OnlineStatusRemoteDataSource {
  OnlineStatusRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<DriverOnlineStatus> fetchOnlineStatus({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: OnlineStatusApiEndpoints.onlineStatus,
      token: accessToken,
      body: const {},
      fallbackMessage: 'Failed to load online status',
    );
    return _parseStatus(decoded, fallbackIsOnline: false);
  }

  @override
  Future<DriverOnlineStatus> updateOnlineStatus({
    required String accessToken,
    required bool isOnline,
  }) async {
    final decoded = await _sendJson(
      method: 'PUT',
      path: OnlineStatusApiEndpoints.onlineStatus,
      token: accessToken,
      body: {'isOnline': isOnline},
      fallbackMessage: 'Failed to update online status',
    );
    return _parseStatus(decoded, fallbackIsOnline: isOnline);
  }

  DriverOnlineStatus _parseStatus(
    Map<String, dynamic> decoded, {
    required bool fallbackIsOnline,
  }) {
    final data = decoded['data'];
    if (data is Map<String, dynamic> && data['isOnline'] is bool) {
      return DriverOnlineStatus(isOnline: data['isOnline'] as bool);
    }
    return DriverOnlineStatus(isOnline: fallbackIsOnline);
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
      final message = _errorMessage(decoded) ??
          decoded['message'] as String? ??
          fallbackMessage;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 409) {
        throw ConflictException(message);
      }
      if (response.statusCode == 400 ||
          response.statusCode == 403 ||
          response.statusCode == 422) {
        throw ServerException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on ConflictException {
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

  String? _errorMessage(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      return error['message'] as String?;
    }
    return null;
  }
}
