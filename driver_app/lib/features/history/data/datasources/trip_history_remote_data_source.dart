import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/history/data/models/history_page_model.dart';
import 'package:driver_app/features/history/data/models/history_trip_details_model.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/domain/value_objects/history_period.dart';
import 'package:http/http.dart' as http;

/// Remote API for Trip History list + details.
abstract class TripHistoryRemoteDataSource {
  Future<HistoryPageModel> getHistory({
    required String accessToken,
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  });

  Future<HistoryTripDetailsModel> getDetails({
    required String accessToken,
    required String tripId,
  });
}

class TripHistoryRemoteDataSourceImpl implements TripHistoryRemoteDataSource {
  TripHistoryRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<HistoryPageModel> getHistory({
    required String accessToken,
    required HistoryFilter filter,
    required HistoryPeriod period,
    String? cursor,
    int limit = 20,
  }) async {
    final query = <String, String>{
      'filter': filter.apiValue,
      'limit': '$limit',
    };
    if (cursor != null && cursor.isNotEmpty) {
      query['cursor'] = cursor;
    }
    _applyPeriod(query, period);

    final decoded = await _sendJson(
      path: ApiConstants.tripHistory,
      accessToken: accessToken,
      query: query,
      fallbackMessage: 'Failed to load trip history',
    );
    return HistoryPageModel.fromJson(decoded);
  }

  @override
  Future<HistoryTripDetailsModel> getDetails({
    required String accessToken,
    required String tripId,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.tripHistoryDetails(tripId),
      accessToken: accessToken,
      fallbackMessage: 'Failed to load trip details',
    );
    return HistoryTripDetailsModel.fromJson(decoded);
  }

  void _applyPeriod(Map<String, String> query, HistoryPeriod period) {
    final now = DateTime.now();
    switch (period) {
      case ThisMonthPeriod():
        final from = DateTime(now.year, now.month, 1);
        final to = DateTime(now.year, now.month + 1, 0);
        query['from'] = _ymd(from);
        query['to'] = _ymd(to);
      case LastMonthPeriod():
        final from = DateTime(now.year, now.month - 1, 1);
        final to = DateTime(now.year, now.month, 0);
        query['from'] = _ymd(from);
        query['to'] = _ymd(to);
      case MonthPeriod(:final year, :final month):
        final from = DateTime(year, month, 1);
        final to = DateTime(year, month + 1, 0);
        query['from'] = _ymd(from);
        query['to'] = _ymd(to);
      case AllTimePeriod():
        break;
    }
  }

  String _ymd(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  Future<Map<String, dynamic>> _sendJson({
    required String path,
    required String accessToken,
    required String fallbackMessage,
    Map<String, String>? query,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path').replace(
      queryParameters: query == null || query.isEmpty ? null : query,
    );

    try {
      final response = await _client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
      );

      final decoded = _decodeBody(response.body);
      final message = decoded['message'] as String? ?? fallbackMessage;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 404) {
        throw NotFoundException(message);
      }
      if (response.statusCode == 400) {
        throw ServerException(message);
      }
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
      throw const NetworkException('Request timed out. Check your connection');
    } on SocketException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } catch (_) {
      throw const NetworkException();
    }
  }

  Map<String, dynamic> _decodeBody(String body) {
    if (body.isEmpty) return <String, dynamic>{};
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) return decoded;
    throw const FormatException('Expected a JSON object');
  }
}
