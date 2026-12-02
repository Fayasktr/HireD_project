import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/models/driver_residential_address_model.dart';
import 'package:driver_app/features/onboardings/data/models/upload_url_result_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/profile/data/models/driver_bank_details_model.dart';
import 'package:driver_app/features/profile/data/models/driver_document_model.dart';
import 'package:driver_app/features/profile/data/models/driver_personal_info_model.dart';
import 'package:driver_app/features/profile/data/models/driver_vehicle_capabilities_model.dart';
import 'package:driver_app/features/profile/data/models/driver_vehicle_profile_model.dart';
import 'package:http/http.dart' as http;

/// Remote API for signed-in driver profile under `/driver/me/*`.
abstract class DriverProfileRemoteDataSource {
  Future<DriverPersonalInfoModel> getPersonalInfo({
    required String accessToken,
  });

  Future<DriverVehicleProfileModel> getVehicleProfile({
    required String accessToken,
  });

  /// `GET /driver/me/vehicle-capabilities`
  Future<DriverVehicleCapabilitiesModel> getVehicleCapabilities({
    required String accessToken,
  });

  /// `PATCH /driver/me/vehicle-capabilities` — at least one array required.
  Future<void> updateVehicleCapabilities({
    required String accessToken,
    List<String>? vehicleTypes,
    List<String>? fuelTypes,
    List<String>? gearTypes,
  });

  /// `PUT /driver/me/location` — update operating zone + interested regions.
  Future<void> updateLocation({
    required String accessToken,
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  });

  /// `GET /driver/me/address` — ACTIVE drivers only.
  Future<DriverResidentialAddressModel> getAddress({
    required String accessToken,
  });

  /// `PUT /driver/me/address` — ACTIVE drivers only.
  Future<DriverResidentialAddressModel> updateAddress({
    required String accessToken,
    required DriverResidentialAddress address,
  });

  Future<DriverBankDetailsModel> getBankDetails({
    required String accessToken,
  });

  Future<DriverBankDetailsModel> updateBankDetails({
    required String accessToken,
    String? accountHolderName,
    String? accountNumber,
    String? ifscCode,
  });

  /// `POST /driver/me/bank/passbook/upload-url`
  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String accessToken,
    required String contentType,
  });

  /// `POST /driver/me/bank/passbook/complete`
  Future<void> completeBankPassbookUpload({
    required String accessToken,
    required String objectKey,
    required String originalFileName,
    required String contentType,
  });

  Future<List<DriverDocumentModel>> getDocuments({
    required String accessToken,
  });

  Future<List<DriverDocumentModel>> getDocumentsByType({
    required String accessToken,
    required String documentType,
  });

  /// `POST /driver/me/documents/{type}/upload-url`
  Future<UploadUrlResultModel> requestDocumentUploadUrl({
    required String accessToken,
    required String documentType,
    String? side,
    required String contentType,
  });

  /// `POST /driver/me/documents/{type}/complete`
  Future<void> completeDocumentUpload({
    required String accessToken,
    required String documentType,
    String? side,
    required String objectKey,
    required String originalFileName,
    required String contentType,
    required int sizeBytes,
  });

  /// `POST /driver/me/profile-picture/upload-url`
  Future<UploadUrlResultModel> requestProfilePictureUploadUrl({
    required String accessToken,
    required String contentType,
  });

  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  });

  /// `POST /driver/me/profile-picture/complete` — returns `profileImageUrl`.
  Future<String> completeProfilePictureUpload({
    required String accessToken,
    required String objectKey,
  });

  Future<void> sendEmailUpdateOtp({
    required String accessToken,
    required String email,
  });

  Future<void> verifyEmailUpdateOtp({
    required String accessToken,
    required String email,
    required String otp,
  });

  Future<void> sendPhoneUpdateOtp({
    required String accessToken,
    required String phone,
  });

  Future<void> verifyPhoneUpdateOtp({
    required String accessToken,
    required String phone,
    required String otp,
  });

  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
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
  Future<DriverResidentialAddressModel> getAddress({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverAddress,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load residential address',
    );
    return DriverResidentialAddressModel.fromJson(decoded);
  }

  @override
  Future<DriverResidentialAddressModel> updateAddress({
    required String accessToken,
    required DriverResidentialAddress address,
  }) async {
    final decoded = await _sendJson(
      method: 'PUT',
      path: ApiConstants.driverAddress,
      accessToken: accessToken,
      body: address.toUpsertJson(),
      fallbackMessage: 'Failed to update residential address',
    );
    return DriverResidentialAddressModel.fromJson(decoded);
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
  Future<DriverVehicleCapabilitiesModel> getVehicleCapabilities({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverVehicleCapabilities,
      accessToken: accessToken,
      fallbackMessage: 'Failed to load vehicle capabilities',
    );
    return DriverVehicleCapabilitiesModel.fromJson(decoded);
  }

  @override
  Future<void> updateVehicleCapabilities({
    required String accessToken,
    List<String>? vehicleTypes,
    List<String>? fuelTypes,
    List<String>? gearTypes,
  }) async {
    final body = <String, dynamic>{};
    if (vehicleTypes != null) body['vehicleTypes'] = vehicleTypes;
    if (fuelTypes != null) body['fuelTypes'] = fuelTypes;
    if (gearTypes != null) body['gearTypes'] = gearTypes;

    await _sendJson(
      method: 'PATCH',
      path: ApiConstants.driverVehicleCapabilities,
      accessToken: accessToken,
      body: body,
      fallbackMessage: 'Failed to update vehicle capabilities',
    );
  }

  @override
  Future<void> updateLocation({
    required String accessToken,
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  }) async {
    final body = <String, dynamic>{
      'zone': zone,
    };
    final normalizedIds = regionIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toList();
    if (normalizedIds.isNotEmpty) {
      body['regionIds'] = normalizedIds;
      body['regionId'] = normalizedIds.first;
    } else {
      final id = regionId?.trim();
      if (id != null && id.isNotEmpty) {
        body['regionId'] = id;
      }
    }

    await _sendJson(
      method: 'PUT',
      path: ApiConstants.driverLocation,
      accessToken: accessToken,
      body: body,
      fallbackMessage: 'Failed to update operating location',
    );
  }

  @override
  Future<DriverBankDetailsModel> getBankDetails({
    required String accessToken,
  }) async {
    final decoded = await _sendJson(
      path: ApiConstants.driverBank,
      accessToken: accessToken,
      fallbackMessage: 'Could not load your bank details. Please try again.',
    );
    return DriverBankDetailsModel.fromJson(decoded);
  }

  @override
  Future<DriverBankDetailsModel> updateBankDetails({
    required String accessToken,
    String? accountHolderName,
    String? accountNumber,
    String? ifscCode,
  }) async {
    final body = <String, dynamic>{};
    final holder = accountHolderName?.trim();
    if (holder != null && holder.isNotEmpty) {
      body['accountHolderName'] = holder;
    }
    final account = accountNumber?.trim();
    if (account != null && account.isNotEmpty) {
      body['accountNumber'] = account;
    }
    final ifsc = ifscCode?.trim();
    if (ifsc != null && ifsc.isNotEmpty) {
      body['ifscCode'] = ifsc.toUpperCase();
    }

    final decoded = await _sendJson(
      method: 'PUT',
      path: ApiConstants.driverBank,
      accessToken: accessToken,
      body: body,
      fallbackMessage:
          'Could not update your bank details. Please check and try again.',
    );
    return DriverBankDetailsModel.fromJson(decoded);
  }

  @override
  Future<UploadUrlResultModel> requestBankPassbookUploadUrl({
    required String accessToken,
    required String contentType,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.driverBankPassbookUploadUrl,
      accessToken: accessToken,
      body: {'contentType': contentType},
      fallbackMessage: 'Failed to create passbook upload URL',
    );
    final model = UploadUrlResultModel.fromJson(decoded);
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid upload URL response');
    }
    return model;
  }

  @override
  Future<void> completeBankPassbookUpload({
    required String accessToken,
    required String objectKey,
    required String originalFileName,
    required String contentType,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverBankPassbookComplete,
      accessToken: accessToken,
      body: {
        'objectKey': objectKey,
        'originalFileName': originalFileName,
        'contentType': contentType,
      },
      fallbackMessage: 'Failed to confirm passbook upload',
    );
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

  @override
  Future<UploadUrlResultModel> requestDocumentUploadUrl({
    required String accessToken,
    required String documentType,
    String? side,
    required String contentType,
  }) async {
    final body = <String, dynamic>{'contentType': contentType};
    if (side != null) body['side'] = side;

    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.driverDocumentUploadUrl(documentType),
      accessToken: accessToken,
      body: body,
      fallbackMessage: 'Failed to create document upload URL',
    );
    final model = UploadUrlResultModel.fromJson(decoded);
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid upload URL response');
    }
    return model;
  }

  @override
  Future<void> completeDocumentUpload({
    required String accessToken,
    required String documentType,
    String? side,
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
    if (side != null) body['side'] = side;

    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverDocumentComplete(documentType),
      accessToken: accessToken,
      body: body,
      fallbackMessage: 'Failed to confirm document upload',
    );
  }

  @override
  Future<UploadUrlResultModel> requestProfilePictureUploadUrl({
    required String accessToken,
    required String contentType,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.driverProfilePictureUploadUrl,
      accessToken: accessToken,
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
  Future<void> uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  }) async {
    try {
      final bytes = await file.readAsBytes();
      final response = await _client.put(
        Uri.parse(uploadUrl),
        headers: {'Content-Type': contentType},
        body: bytes,
      );
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw const ServerException('Failed to upload profile picture');
      }
    } on ServerException {
      rethrow;
    } on SocketException {
      throw const NetworkException();
    } on TimeoutException {
      throw const NetworkException('Request timed out. Check your connection');
    } on http.ClientException {
      throw const NetworkException();
    } catch (_) {
      throw const NetworkException();
    }
  }

  @override
  Future<String> completeProfilePictureUpload({
    required String accessToken,
    required String objectKey,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: ApiConstants.driverProfilePictureComplete,
      accessToken: accessToken,
      body: {'objectKey': objectKey},
      fallbackMessage: 'Failed to confirm profile picture upload',
    );
    final data = decoded['data'];
    final url = data is Map<String, dynamic>
        ? data['profileImageUrl'] as String?
        : null;
    if (url == null || url.isEmpty) {
      throw const ServerException('Profile picture URL missing from response');
    }
    return url;
  }

  @override
  Future<void> sendEmailUpdateOtp({
    required String accessToken,
    required String email,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverEmailSendOtp,
      accessToken: accessToken,
      body: {'email': email},
      fallbackMessage: 'Failed to send email OTP',
    );
  }

  @override
  Future<void> verifyEmailUpdateOtp({
    required String accessToken,
    required String email,
    required String otp,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverEmailVerifyOtp,
      accessToken: accessToken,
      body: {'email': email, 'otp': otp},
      fallbackMessage: 'Failed to verify email OTP',
    );
  }

  @override
  Future<void> sendPhoneUpdateOtp({
    required String accessToken,
    required String phone,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverPhoneSendOtp,
      accessToken: accessToken,
      body: {'phone': phone},
      fallbackMessage: 'Failed to send phone OTP',
    );
  }

  @override
  Future<void> verifyPhoneUpdateOtp({
    required String accessToken,
    required String phone,
    required String otp,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverPhoneVerifyOtp,
      accessToken: accessToken,
      body: {'phone': phone, 'otp': otp},
      fallbackMessage: 'Failed to verify phone OTP',
    );
  }

  @override
  Future<void> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
  }) async {
    await _sendJson(
      method: 'POST',
      path: ApiConstants.driverChangePassword,
      accessToken: accessToken,
      body: {
        'currentPassword': currentPassword,
        'newPassword': newPassword,
      },
      fallbackMessage: 'Failed to change password',
    );
  }

  Future<Map<String, dynamic>> _sendJson({
    required String path,
    required String accessToken,
    required String fallbackMessage,
    String method = 'GET',
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('${ApiConstants.baseUrl}$path');

    try {
      final headers = <String, String>{
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $accessToken',
      };

      final http.Response response;
      switch (method) {
        case 'PUT':
          response = await _client.put(
            uri,
            headers: headers,
            body: jsonEncode(body ?? const <String, dynamic>{}),
          );
        case 'PATCH':
          response = await _client.patch(
            uri,
            headers: headers,
            body: jsonEncode(body ?? const <String, dynamic>{}),
          );
        case 'POST':
          response = await _client.post(
            uri,
            headers: headers,
            body: jsonEncode(body ?? const <String, dynamic>{}),
          );
        default:
          response = await _client.get(uri, headers: headers);
      }

      final decoded = _decodeBody(response.body);
      final message = _errorMessage(decoded) ?? fallbackMessage;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 404) {
        throw NotFoundException(message);
      }
      if (response.statusCode == 409) {
        throw ConflictException(message);
      }
      if (response.statusCode == 422 || response.statusCode == 400) {
        throw ValidationException(message);
      }
      throw ServerException(message);
    } on UnauthorizedException {
      rethrow;
    } on NotFoundException {
      rethrow;
    } on ConflictException {
      rethrow;
    } on ValidationException {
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

  /// Reads `error.message` from the standard API error envelope.
  String? _errorMessage(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      final nested = error['message'];
      if (nested is String && nested.trim().isNotEmpty) {
        return nested.trim();
      }
    }
    final topLevel = decoded['message'];
    if (topLevel is String && topLevel.trim().isNotEmpty) {
      return topLevel.trim();
    }
    return null;
  }
}
