import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/models/upload_url_result_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:http/http.dart' as http;

/// Remote API + S3 access for driver document onboarding.
abstract class OnboardingRemoteDataSource {
  Future<UploadUrlResultModel> requestUploadUrl({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String contentType,
  });

  /// Streams [file] to the presigned [uploadUrl] without buffering as Uint8List.
  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  });

  Future<void> completeUpload({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  });

  Future<void> submitOnboarding({required String token});
}

class OnboardingRemoteDataSourceImpl implements OnboardingRemoteDataSource {
  OnboardingRemoteDataSourceImpl({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;

  @override
  Future<UploadUrlResultModel> requestUploadUrl({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String contentType,
  }) async {
    final body = <String, dynamic>{'contentType': contentType};
    if (side != null) body['side'] = _sideApiValue(side);

    final decoded = await _postJson(
      path: ApiConstants.documentUploadUrl(documentType.apiValue),
      token: token,
      body: body,
      fallbackMessage: 'Failed to create upload URL',
    );
    final model = UploadUrlResultModel.fromJson(decoded);
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid upload URL response');
    }
    return model;
  }

  @override
  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  }) async {
    try {
      final length = await file.length();
      final request = http.StreamedRequest('PUT', Uri.parse(uploadUrl))
        ..headers['Content-Type'] = contentType
        ..contentLength = length;

      // Stream the file directly — do not load it into a Uint8List first.
      file.openRead().listen(
        request.sink.add,
        onError: request.sink.addError,
        onDone: request.sink.close,
        cancelOnError: true,
      );

      final streamed = await _client.send(request);
      final response = await http.Response.fromStream(streamed);

      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw const ServerException('Failed to upload file to storage');
      }
    } on ServerException {
      rethrow;
    } on SocketException {
      throw const NetworkException();
    } on http.ClientException {
      throw const NetworkException();
    } catch (_) {
      throw const NetworkException();
    }
  }

  @override
  Future<void> completeUpload({
    required String token,
    required DriverDocumentType documentType,
    DocumentSide? side,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  }) async {
    final body = <String, dynamic>{
      'objectKey': objectKey,
      'originalFileName': originalFileName,
      'contentType': contentType,
      'sizeBytes': sizeBytes,
    };
    if (side != null) body['side'] = _sideApiValue(side);

    await _postJson(
      path: ApiConstants.documentComplete(documentType.apiValue),
      token: token,
      body: body,
      fallbackMessage: 'Failed to confirm document upload',
    );
  }

  @override
  Future<void> submitOnboarding({required String token}) async {
    await _postJson(
      path: ApiConstants.onboardingSubmit,
      token: token,
      body: const {},
      fallbackMessage: 'Failed to submit documents for review',
    );
  }

  Future<Map<String, dynamic>> _postJson({
    required String path,
    required String token,
    required Map<String, dynamic> body,
    required String fallbackMessage,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

    try {
      final response = await _client.post(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(body),
      );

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
      if (response.statusCode == 409) {
        throw ConflictException(message);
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

  String _sideApiValue(DocumentSide side) {
    switch (side) {
      case DocumentSide.front:
        return 'FRONT';
      case DocumentSide.back:
        return 'BACK';
    }
  }
}
