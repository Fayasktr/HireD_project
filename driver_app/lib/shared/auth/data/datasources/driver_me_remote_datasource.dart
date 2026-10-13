import 'dart:convert';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/shared/auth/data/models/authenticated_driver_model.dart';
import 'package:http/http.dart' as http;

/// Remote access to `GET /driver-auth/me`.
abstract class DriverMeRemoteDataSource {
  Future<AuthenticatedDriverModel> getMe({required String accessToken});
}

class DriverMeRemoteDataSourceImpl implements DriverMeRemoteDataSource {
  DriverMeRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<AuthenticatedDriverModel> getMe({required String accessToken}) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.me}');

    try {
      final response = await _client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
      );

      final decoded = response.body.isNotEmpty
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};
      final message =
          decoded['message'] as String? ?? 'Failed to load driver profile';

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return AuthenticatedDriverModel.fromJson(decoded);
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 403) {
        throw ServerException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on ServerException {
      rethrow;
    } on FormatException {
      throw const ServerException('Invalid response from server');
    } catch (_) {
      throw const NetworkException();
    }
  }
}
