import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/data/wallet_endpoint_manager.dart';
import 'package:http/http.dart' as http;

abstract class WalletRemoteDataSource {
  Future<WalletTransactionsResponseModel> getTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  });
}

class WalletRemoteDataSourceImpl implements WalletRemoteDataSource {
  WalletRemoteDataSourceImpl({http.Client? client})
    : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<WalletTransactionsResponseModel> getTransactions({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    final uri =
        Uri.parse(
          '${ApiConstants.baseUrl}${WalletEndpointManager.getTransactionsApiEndpoint}',
        ).replace(
          queryParameters: {
            'from': fromUtc.toUtc().toIso8601String(),
            'to': toUtc.toUtc().toIso8601String(),
          },
        );

    try {
      final response = await _client.get(
        uri,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
      );

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};
      final message = _messageFrom(decoded, 'Failed to load wallet');

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return WalletTransactionsResponseModel.fromJson(decoded);
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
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

  String _messageFrom(Map<String, dynamic> decoded, String fallback) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      final nested = error['message'];
      if (nested is String && nested.isNotEmpty) return nested;
    }
    final topLevel = decoded['message'];
    if (topLevel is String && topLevel.isNotEmpty) return topLevel;
    return fallback;
  }
}
