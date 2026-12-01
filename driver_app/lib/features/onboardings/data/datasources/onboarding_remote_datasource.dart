import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/data/models/onboarding_status_model.dart';
import 'package:driver_app/features/onboardings/data/models/upload_url_result_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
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

  /// `PUT /driver-onboarding/profile/address`
  Future<DriverResidentialAddressModel> saveResidentialAddress({
    required String token,
    required DriverResidentialAddress address,
  });

  /// `GET /driver-onboarding/profile/address`
  Future<DriverResidentialAddressModel> getResidentialAddress({
    required String token,
  });

  /// `GET /driver-onboarding/profile/operational-details`
  ///
  /// Returns zone + vehicle/fuel/gear capability arrays. May also include
  /// `regionId` / `regionIds` once the backend enriches the payload.
  Future<Map<String, dynamic>> getOperationalDetails({
    required String token,
  });

  /// `PUT /driver-onboarding/profile/vehicle` — full vehicle-capabilities save.
  Future<void> saveVehicleDetails({
    required String token,
    required List<String> vehicleTypes,
    required List<String> fuelTypes,
    required List<String> gearTypes,
  });

  Future<void> saveOperatingLocation({
    required String token,
    required String zone,
    String pincode = '',
    String? locality,
    String? regionId,
    List<String> regionIds = const [],
  });

  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String token,
    required String contentType,
  });

  Future<void> completeBankPassbookUpload({
    required String token,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  });

  Future<void> saveBankDetails({
    required String token,
    required String accountHolderName,
    required String accountNumber,
    required String ifscCode,
    required String passbookObjectKey,
  });

  Future<Map<String, dynamic>> getBankDetails({
    required String accessToken,
  });

  /// Starts a direct S3 upload for the onboarding profile picture.
  ///
  /// `POST /driver-onboarding/profile-picture/upload-url` — onboarding bearer.
  Future<UploadUrlResultModel> requestProfilePhotoUploadUrl({
    required String token,
    required String contentType,
  });

  /// Confirms the profile picture object after a successful S3 PUT.
  ///
  /// `POST /driver-onboarding/profile-picture/complete` with `{ objectKey }`.
  /// Returns the public `profileImageUrl` from the success payload.
  Future<String?> completeProfilePhotoUpload({
    required String token,
    required String objectKey,
  });

  Future<OnboardingStatusModel> getOnboardingStatus({required String token});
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

    final decoded = await _sendJson(
      method: 'POST',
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

    await _sendJson(
      method: 'POST',
      path: ApiConstants.documentComplete(documentType.apiValue),
      token: token,
      body: body,
      fallbackMessage: 'Failed to confirm document upload',
    );
  }

  @override
  Future<void> submitOnboarding({required String token}) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.onboardingSubmit,
      token: token,
      body: const {},
      fallbackMessage: 'Failed to submit documents for review',
    );
  }

  @override
  Future<DriverResidentialAddressModel> saveResidentialAddress({
    required String token,
    required DriverResidentialAddress address,
  }) async {
    final decoded = await _sendJson(
      method: 'PUT',
      path: ApiConstants.onboardingAddress,
      token: token,
      body: address.toUpsertJson(),
      fallbackMessage: 'Failed to save residential address',
    );
    return DriverResidentialAddressModel.fromJson(decoded);
  }

  @override
  Future<DriverResidentialAddressModel> getResidentialAddress({
    required String token,
  }) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: ApiConstants.onboardingAddress,
      token: token,
      body: const {},
      fallbackMessage: 'Failed to load residential address',
    );
    return DriverResidentialAddressModel.fromJson(decoded);
  }

  @override
  Future<Map<String, dynamic>> getOperationalDetails({
    required String token,
  }) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: ApiConstants.onboardingOperationalDetails,
      token: token,
      body: const {},
      fallbackMessage: 'Failed to load operational details',
    );
    final data = decoded['data'];
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    return decoded;
  }

  @override
  Future<void> saveVehicleDetails({
    required String token,
    required List<String> vehicleTypes,
    required List<String> fuelTypes,
    required List<String> gearTypes,
  }) async {
    await _sendJson(
      method: 'PUT',
      path: ApiConstants.onboardingVehicle,
      token: token,
      body: {
        'vehicleTypes': vehicleTypes,
        'fuelTypes': fuelTypes,
        'gearTypes': gearTypes,
      },
      fallbackMessage: 'Failed to save vehicle capabilities',
    );
  }

  @override
  Future<void> saveOperatingLocation({
    required String token,
    required String zone,
    String pincode = '',
    String? locality,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    final body = <String, dynamic>{
      'zone': zone,
    };
    if (pincode.isNotEmpty) body['pincode'] = pincode;
    final normalizedIds = regionIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toList();
    if (normalizedIds.isNotEmpty) {
      body['regionIds'] = normalizedIds;
      body['regionId'] = normalizedIds.first;
    } else if (regionId != null && regionId.isNotEmpty) {
      body['regionId'] = regionId;
    }
    if (locality != null) body['locality'] = locality;

    await _sendJson(
      method: 'PUT',
      path: ApiConstants.onboardingLocation,
      token: token,
      body: body,
      fallbackMessage: 'Failed to save location details',
    );
  }

  @override
  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String token,
    required String contentType,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.onboardingBankPassbookUploadUrl,
      token: token,
      body: {'contentType': contentType},
      fallbackMessage:
          'Could not prepare your passbook upload. Please try again.',
    );
    final model = UploadUrlResultModel.fromJson(decoded);
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException(
        'Could not prepare your passbook upload. Please try again.',
      );
    }
    return model;
  }

  @override
  Future<void> completeBankPassbookUpload({
    required String token,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.onboardingBankPassbookComplete,
      token: token,
      body: {
        'objectKey': objectKey,
        'originalFileName': originalFileName,
        'contentType': contentType,
        'sizeBytes': sizeBytes,
      },
      fallbackMessage:
          'Could not upload your passbook photo. Please try again.',
    );
  }

  @override
  Future<void> saveBankDetails({
    required String token,
    required String accountHolderName,
    required String accountNumber,
    required String ifscCode,
    required String passbookObjectKey,
  }) async {
    await _sendJson(
      method: 'PUT',
      path: ApiConstants.onboardingBank,
      token: token,
      body: {
        'accountHolderName': accountHolderName,
        'accountNumber': accountNumber,
        'ifscCode': ifscCode,
        'passbookObjectKey': passbookObjectKey,
      },
      fallbackMessage:
          'Could not save your bank details. Please check and try again.',
    );
  }

  @override
  Future<Map<String, dynamic>> getBankDetails({
    required String accessToken,
  }) async {
    return _sendJson(
      method: 'GET',
      path: ApiConstants.driverBank,
      token: accessToken,
      body: const {},
      fallbackMessage:
          'Could not load your bank details. Please try again.',
    );
  }

  @override
  Future<UploadUrlResultModel> requestProfilePhotoUploadUrl({
    required String token,
    required String contentType,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.onboardingProfilePictureUploadUrl,
      token: token,
      body: {'contentType': contentType},
      fallbackMessage: 'Failed to create profile picture upload URL',
    );
    final model = UploadUrlResultModel.fromJson(decoded);
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid upload URL response');
    }
    return model;
  }

  @override
  Future<String?> completeProfilePhotoUpload({
    required String token,
    required String objectKey,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.onboardingProfilePictureComplete,
      token: token,
      body: {'objectKey': objectKey},
      fallbackMessage: 'Failed to confirm profile picture upload',
    );
    final data = decoded['data'];
    if (data is Map<String, dynamic>) {
      return data['profileImageUrl'] as String?;
    }
    return null;
  }

  @override
  Future<OnboardingStatusModel> getOnboardingStatus({
    required String token,
  }) async {
    final decoded = await _sendJson(
      method: 'GET',
      path: ApiConstants.onboardingStatus,
      token: token,
      body: const {},
      fallbackMessage: 'Failed to load verification status',
    );
    return OnboardingStatusModel.fromJson(decoded);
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
      final response = await _client.send(request);
      final parsed = await http.Response.fromStream(response);

      final decoded = parsed.body.isNotEmpty
          ? jsonDecode(parsed.body) as Map<String, dynamic>
          : <String, dynamic>{};
      final message = decoded['message'] as String? ?? fallbackMessage;

      if (parsed.statusCode >= 200 && parsed.statusCode < 300) {
        return decoded;
      }
      if (parsed.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (parsed.statusCode == 404) {
        throw NotFoundException(message);
      }
      if (parsed.statusCode == 409) {
        throw ConflictException(message);
      }
      if (parsed.statusCode == 422 || parsed.statusCode == 400) {
        throw ServerException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on NotFoundException {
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
