import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/data/wallet_endpoint_manager.dart';
import 'package:http/http.dart' as http;

abstract class WalletRemoteDataSource {
  Future<WalletEarningsResponseModel> getEarnings({
    required String accessToken,
  });

  Future<WalletTransactionsResponseModel> getMonthTransactions({
    required String accessToken,
  });

  Future<WalletTransactionsResponseModel> getTransactionsInRange({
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
  Future<WalletEarningsResponseModel> getEarnings({
    required String accessToken,
  }) {
    return _get(
      path: WalletEndpointManager.getEarningsApiEndpoint,
      accessToken: accessToken,
      parse: WalletEarningsResponseModel.fromJson,
      failureMessage: 'Failed to load wallet earnings',
    );
  }

  @override
  Future<WalletTransactionsResponseModel> getMonthTransactions({
    required String accessToken,
  }) {
    return _get(
      path: WalletEndpointManager.getTransactionsApiEndpoint,
      accessToken: accessToken,
      parse: WalletTransactionsResponseModel.fromJson,
      failureMessage: 'Failed to load wallet transactions',
    );
  }

  @override
  Future<WalletTransactionsResponseModel> getTransactionsInRange({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) {
    return _get(
      path: WalletEndpointManager.getTransactionsRangeApiEndpoint,
      accessToken: accessToken,
      queryParameters: {
        'from': _apiUtc(fromUtc),
        'to': _apiUtc(toUtc),
      },
      parse: WalletTransactionsResponseModel.fromJson,
      failureMessage: 'Failed to load wallet transactions',
    );
  }

  Future<T> _get<T>({
    required String path,
    required String accessToken,
    required T Function(Map<String, dynamic> json) parse,
    required String failureMessage,
    Map<String, String>? queryParameters,
  }) async {
    final uri = Uri.parse(
      '${ApiConstants.baseUrl}$path',
    ).replace(queryParameters: queryParameters);

    try {
      final response = await _client.get(
        uri,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
      );

      final decoded = _decodeObject(response.body);
      final message = _messageFrom(decoded, failureMessage);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return parse(decoded);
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

  Map<String, dynamic> _decodeObject(String body) {
    if (body.isEmpty) return <String, dynamic>{};
    final decoded = jsonDecode(body);
    if (decoded is! Map) {
      throw const FormatException('Invalid response from server');
    }
    return Map<String, dynamic>.from(decoded);
  }

  String _apiUtc(DateTime value) => value.toUtc().toIso8601String();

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
