import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/concern/data/concern_endpoint_manager.dart';
import 'package:driver_app/features/concern/data/dto/concern_request_dto.dart';
import 'package:driver_app/features/concern/data/dto/concern_response_dto.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:http/http.dart' as http;

/// Remote API for concerns.
abstract class ConcernRemoteDataSource {
  Future<CreateConcernResponseDto> createConcern({
    required String tripId,
    required ConcernRequestDto request,
  });

  Future<List<ConcernHistoryItemDto>> fetchConcernHistory({
    String? tripId,
    ConcernType? type,
  });

  Future<ConcernHistoryItemDto> fetchConcernById(String concernId);
}

/// Live [ConcernRemoteDataSource] against `/api/v1/driver/.../concerns`.
class ConcernRemoteDataSourceImpl implements ConcernRemoteDataSource {
  ConcernRemoteDataSourceImpl({required this.tokens, http.Client? client})
    : _client = client ?? http.Client();

  final TokenManager tokens;
  final http.Client _client;

  @override
  Future<CreateConcernResponseDto> createConcern({
    required String tripId,
    required ConcernRequestDto request,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ConcernEndpointManager.createConcern(tripId),
      body: request.toJson(),
      fallbackMessage: 'Failed to create concern',
      successStatuses: const {201, 200},
    );
    return CreateConcernResponseDto.fromJson(decoded);
  }

  @override
  Future<List<ConcernHistoryItemDto>> fetchConcernHistory({
    String? tripId,
    ConcernType? type,
  }) async {
    final query = <String, String>{
      if (tripId != null && tripId.isNotEmpty) 'tripId': tripId,
      if (type != null) 'type': type.apiValue,
    };
    final path = query.isEmpty
        ? ConcernEndpointManager.concernHistory
        : Uri(
            path: ConcernEndpointManager.concernHistory,
            queryParameters: query,
          ).toString();

    final decoded = await _sendJson(
      method: 'GET',
      path: path,
      fallbackMessage: 'Failed to load concern history',
    );

    final list = _asList(decoded);
    return list
        .whereType<Map<String, dynamic>>()
        .map(ConcernHistoryItemDto.fromJson)
        .toList(growable: false);
  }

  @override
  Future<ConcernHistoryItemDto> fetchConcernById(String concernId) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: ConcernEndpointManager.getConcern(concernId),
      fallbackMessage: 'Failed to load concern',
    );
    final data = decoded['data'];
    final map = data is Map<String, dynamic> ? data : decoded;
    return ConcernHistoryItemDto.fromJson(map);
  }

  Future<Map<String, dynamic>> _sendJson({
    required String method,
    required String path,
    Map<String, dynamic>? body,
    required String fallbackMessage,
    Set<int> successStatuses = const {200},
  }) async {
    final token = await tokens.readAccessBearer();
    if (token == null || token.isEmpty) {
      throw const UnauthorizedException();
    }

    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

    try {
      final request = http.Request(method, uri)
        ..headers.addAll({
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        });
      if (method != 'GET' && body != null) {
        request.body = jsonEncode(body);
      }

      final streamed = await _client.send(request);
      final response = await http.Response.fromStream(streamed);
      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body)
          : <String, dynamic>{};

      final map = decoded is Map<String, dynamic>
          ? decoded
          : <String, dynamic>{'data': decoded};
      final message =
          _errorMessage(map) ?? map['message'] as String? ?? fallbackMessage;

      if (successStatuses.contains(response.statusCode) ||
          (response.statusCode >= 200 && response.statusCode < 300)) {
        return map;
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 403) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 409) {
        throw ConflictException(message);
      }
      if (response.statusCode == 400 || response.statusCode == 422) {
        throw ServerException(message);
      }
      if (response.statusCode == 404) {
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

  List<dynamic> _asList(Map<String, dynamic> decoded) {
    final data = decoded['data'];
    if (data is List) return data;
    if (decoded['concerns'] is List) return decoded['concerns'] as List;
    if (data is Map<String, dynamic> && data['concerns'] is List) {
      return data['concerns'] as List;
    }
    // Bare array wrapped by caller as { data: [...] } already handled above.
    return const [];
  }

  String? _errorMessage(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      return error['message'] as String?;
    }
    return null;
  }
}
