import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/profile/data/models/driver_document_model.dart';
import 'package:driver_app/features/profile/data/models/driver_personal_info_model.dart';
import 'package:driver_app/features/profile/data/models/driver_vehicle_profile_model.dart';
import 'package:http/http.dart' as http;

/// Remote API for signed-in driver profile reads under `/driver/me/*`.
abstract class DriverProfileRemoteDataSource {
  Future<DriverPersonalInfoModel> getPersonalInfo({
    required String accessToken,
  });

  Future<DriverVehicleProfileModel> getVehicleProfile({
    required String accessToken,
  });

  Future<List<DriverDocumentModel>> getDocuments({
    required String accessToken,
  });

  Future<List<DriverDocumentModel>> getDocumentsByType({
    required String accessToken,
    required String documentType,
  });
}

class DriverProfileRemoteDataSourceImpl
    implements DriverProfileRemoteDataSource {
  DriverProfileRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<DriverPersonalInfoModel> getPersonalInfo({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverPersonalInfo,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load personal information',
    );
    return DriverPersonalInfoModel.fromJson(decoded);
  }

  @override
  Future<DriverVehicleProfileModel> getVehicleProfile({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverVehicle,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load vehicle information',
    );
    return DriverVehicleProfileModel.fromJson(decoded);
  }

  @override
  Future<List<DriverDocumentModel>> getDocuments({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverDocuments,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load documents',
    );
    return DriverDocumentModel.listFromEnvelope(decoded);
  }

  @override
  Future<List<DriverDocumentModel>> getDocumentsByType({
    required String accessToken,
    required String documentType,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverDocumentByType(documentType),
      accessToken: accessToken,
      fallbackMessage: 'Failed to load document',
    );
    return DriverDocumentModel.listFromEnvelope(decoded);
  }

  Future<Map<String, dynamic>> _sendJson({
    required String path,
    required String accessToken,
    required String fallbackMessage,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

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
      if (response.statusCode == 422) {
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
