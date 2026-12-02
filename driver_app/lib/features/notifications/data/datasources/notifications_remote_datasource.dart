import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/notifications/data/models/driver_notification_model.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:http/http.dart' as http;

/// Remote API for driver in-app notifications.
abstract class NotificationsRemoteDataSource {
  Future<DriverNotificationPage> getNotifications({
    required String accessToken,
    int page = 1,
    int limit = 20,
  });

  Future<void> markAsRead({
    required String accessToken,
    required String notificationId,
  });

  Future<int> markAllAsRead({required String accessToken});
}

class NotificationsRemoteDataSourceImpl
    implements NotificationsRemoteDataSource {
  NotificationsRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<DriverNotificationPage> getNotifications({
    required String accessToken,
    int page = 1,
    int limit = 20,
  }) async {
    final uri = Uri.parse(
      '${ApiConstants.baseUrl}${ApiConstants.driverNotifications}',
    ).replace(queryParameters: {'page': '$page', 'limit': '$limit'});

    final decoded = await _send(
      uri: uri,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load notifications',
    );
    return DriverNotificationListModel.fromJson(decoded);
  }

  @override
  Future<void> markAsRead({
    required String accessToken,
    required String notificationId,
  }) async {
    await _send(
      uri: Uri.parse(
        '${ApiConstants.baseUrl}'
        '${ApiConstants.driverNotificationRead(notificationId)}',
      ),
      accessToken: accessToken,
      method: 'PATCH',
      fallbackMessage: 'Failed to update notification',
    );
  }

  @override
  Future<int> markAllAsRead({required String accessToken}) async {
    final decoded = await _send(
      uri: Uri.parse(
        '${ApiConstants.baseUrl}${ApiConstants.driverNotificationsMarkAllRead}',
      ),
      accessToken: accessToken,
      method: 'PATCH',
      fallbackMessage: 'Failed to update notifications',
    );
    final data = decoded['data'];
    if (data is Map && data['affectedCount'] is num) {
      return (data['affectedCount'] as num).toInt();
    }
    return 0;
  }

  Future<Map<String, dynamic>> _send({
    required Uri uri,
    required String accessToken,
    String method = 'GET',
    required String fallbackMessage,
  }) async {
    try {
      final request = http.Request(method, uri)
        ..headers.addAll({
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        });

      final streamed = await _client.send(request);
      final response = await http.Response.fromStream(streamed);
      final decoded = _decodeObject(response.body);
      final message = _messageFrom(decoded, fallbackMessage);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }
      if (response.statusCode == 401) throw UnauthorizedException(message);
      if (response.statusCode == 404) throw NotFoundException(message);
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on NotFoundException {
      rethrow;
    } on ServerException {
      rethrow;
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } on TimeoutException {
      throw const NetworkException();
    } on SocketException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } catch (_) {
      throw const NetworkException();
    }
  }

  Map<String, dynamic> _decodeObject(String body) {
    if (body.isEmpty) return <String, dynamic>{};
    final decoded = jsonDecode(body);
    if (decoded is! Map) {
      throw const FormatException('Invalid response from server');
    }
    return Map<String, dynamic>.from(decoded);
  }

  String _messageFrom(Map<String, dynamic> decoded, String fallback) {
    final error = decoded['error'];
    if (error is Map && error['message'] is String) {
      return error['message'] as String;
    }
    final topLevel = decoded['message'];
    if (topLevel is String && topLevel.isNotEmpty) return topLevel;
    return fallback;
  }
}
