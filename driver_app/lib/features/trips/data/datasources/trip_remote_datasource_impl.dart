import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/constants/api_constants.dart';
import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/core/sync/evidence_upload_queue.dart';
import 'package:driver_app/features/trips/data/cache/trips_list_cache.dart';
import 'package:driver_app/features/trips/data/datasources/trip_remote_datasource.dart';
import 'package:driver_app/features/trips/data/exceptions/trip_remote_exceptions.dart';
import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/data/models/trip_upload_url_model.dart';
import 'package:driver_app/features/trips/data/trip_management_endpoint_manager.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/close_trip_result.dart';
import 'package:driver_app/features/trips/domain/entities/closure_otp_dispatch_result.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/discrepancy_explanation_result.dart';
import 'package:driver_app/features/trips/domain/entities/expense_type.dart';
import 'package:driver_app/features/trips/domain/entities/start_trip_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_type.dart';
import 'package:driver_app/features/trips/domain/entities/trip_evidence_upload_url.dart';
import 'package:driver_app/features/trips/domain/entities/trip_payout_hold_status.dart';
import 'package:driver_app/features/trips/domain/entities/vehicle_photo_set.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// Live [TripRemoteDataSource] against `/api/v1/driver/trips`.
///
/// [selfiePath] / [receiptPath] arguments from the app are **local file paths**.
/// This class requests a signed upload URL, PUTs the file to S3, then sends the
/// returned `objectKey` to the trip APIs.
class TripRemoteDataSourceImpl implements TripRemoteDataSource {
  TripRemoteDataSourceImpl({
    required this._tokens,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final TokenManager _tokens;
  final http.Client _client;

  @override
  Future<List<Trip>> fetchDriverTrips() async {
    final decoded = await _sendJson(
      method: 'GET',
      path: TripManagementEndpointManager.tripsGettingApiEndpoint,
      fallbackMessage: 'Failed to load trips',
    );
    final data = _dataMap(decoded);
    final rawTrips = data['trips'];
    if (rawTrips is! List) return const [];

    final maps = rawTrips
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList(growable: false);

    await TripsListCache.saveRawMaps(maps);

    return maps
        .map(TripModel.fromJson)
        .map((m) => m.toEntity())
        .toList(growable: false);
  }

  @override
  Future<String> uploadStartSelfie({
    required String tripId,
    required String localPath,
  }) async {
    final contentType = _contentTypeForPath(localPath);
    final upload = await _requestUploadUrl(
      path: TripManagementEndpointManager.tripStartSelfieUploadUrlApiEndpoint(
        tripId,
      ),
      contentType: contentType,
      fallbackMessage: 'Failed to create selfie upload URL',
    );
    await _uploadFileToS3(
      uploadUrl: upload.uploadUrl,
      file: File(localPath),
      contentType: contentType,
    );
    return upload.objectKey;
  }

  @override
  Future<Trip> startTrip({
    required String tripId,
    required StartTripRequest request,
  }) async {
    final startOdoKey = await _uploadEvidenceFile(
      tripId: tripId,
      evidenceType: TripEvidenceType.startOdometer,
      localPath: request.startOdometerPhotoPath,
    );

    // Prefer an already-uploaded S3 key; otherwise upload a local file path.
    final selfie = request.selfiePath?.trim();
    if (selfie == null || selfie.isEmpty) {
      throw const ServerException('Start selfie is required');
    }
    final String selfieKey;
    if (selfie.startsWith('trip-start-selfies/')) {
      selfieKey = selfie;
    } else {
      selfieKey = await uploadStartSelfie(tripId: tripId, localPath: selfie);
    }

    final vehicleKeys = request.vehiclePhotos == null
        ? null
        : await _uploadVehiclePhotoSet(
            tripId: tripId,
            photos: request.vehiclePhotos!,
            front: TripEvidenceType.vehicleFront,
            back: TripEvidenceType.vehicleBack,
            left: TripEvidenceType.vehicleLeft,
            right: TripEvidenceType.vehicleRight,
          );
    final secondaryKeys = request.secondaryVehiclePhotos == null
        ? null
        : await _uploadVehiclePhotoSet(
            tripId: tripId,
            photos: request.secondaryVehiclePhotos!,
            front: TripEvidenceType.secondaryVehicleFront,
            back: TripEvidenceType.secondaryVehicleBack,
            left: TripEvidenceType.secondaryVehicleLeft,
            right: TripEvidenceType.secondaryVehicleRight,
          );

    final checklistItems = request.customChecklistItems == null
        ? null
        : await _uploadCustomChecklistPhotos(
            tripId: tripId,
            items: request.customChecklistItems!,
          );

    final body = StartTripRequest(
      startOdometerReading: request.startOdometerReading,
      startOdometerPhotoPath: startOdoKey,
      selfiePath: selfieKey,
      vehiclePhotos: vehicleKeys,
      secondaryVehiclePhotos: secondaryKeys,
      handoverChecklist: request.handoverChecklist,
      customChecklistItems: checklistItems,
      location: request.location,
      legIndex: request.legIndex,
    ).toJson();

    final decoded = await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripStartingApiEndpoint(tripId),
      body: body,
      fallbackMessage: 'Failed to start trip',
    );

    return TripModel.fromJson(_dataMap(decoded)).toEntity();
  }

  @override
  Future<List<CustomChecklistItemCompletion>> saveChecklistItem({
    required String tripId,
    required SaveTripChecklistItemRequest request,
  }) async {
    var outgoing = request;
    final photo = request.photoPath?.trim();
    if (request.completed &&
        photo != null &&
        photo.isNotEmpty &&
        !photo.startsWith('trip-evidence/')) {
      final key = await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: TripEvidenceType.customStep,
        localPath: photo,
      );
      outgoing = SaveTripChecklistItemRequest(
        id: request.id,
        label: request.label,
        completed: request.completed,
        value: request.value,
        photoPath: key,
      );
    }

    final decoded = await _sendJson(
      method: 'PATCH',
      path: TripManagementEndpointManager.tripChecklistItemApiEndpoint(tripId),
      body: outgoing.toJson(),
      fallbackMessage: 'Failed to save checklist item',
    );
    final data = _dataMap(decoded);
    final raw = data['customChecklistItems'];
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => CustomChecklistItemCompletion.fromJson(
              Map<String, dynamic>.from(e),
            ))
        .toList(growable: false);
  }

  @override
  Future<TripEvidenceUploadUrl> requestEvidenceUploadUrl({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String contentType,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripEvidenceUploadUrlApiEndpoint(
        tripId,
      ),
      body: {
        'evidenceType': evidenceType.apiValue,
        'contentType': contentType,
      },
      fallbackMessage: 'Failed to create evidence upload URL',
    );
    final model = TripUploadUrlModel.fromJson(_dataMap(decoded));
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid evidence upload URL response');
    }
    return TripEvidenceUploadUrl(
      objectKey: model.objectKey,
      uploadUrl: model.uploadUrl,
      expiresAt: model.expiresAt == null
          ? null
          : DateTime.tryParse(model.expiresAt!)?.toUtc(),
    );
  }

  @override
  Future<void> addExpense({
    required String tripId,
    required ExpenseType type,
    required double amount,
    String? description,
    String? receiptPath,
  }) async {
    String? receiptObjectKey;
    final localReceipt = receiptPath?.trim();
    if (localReceipt != null && localReceipt.isNotEmpty) {
      final contentType = _contentTypeForPath(localReceipt);
      final upload = await _requestUploadUrl(
        path: TripManagementEndpointManager
            .tripExpenseReceiptUploadUrlApiEndpoint(tripId),
        contentType: contentType,
        fallbackMessage: 'Failed to create receipt upload URL',
      );
      await _uploadFileToS3(
        uploadUrl: upload.uploadUrl,
        file: File(localReceipt),
        contentType: contentType,
      );
      receiptObjectKey = upload.objectKey;
    }

    await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripExpenseAddingApiEndpoint(tripId),
      body: {
        'type': type.name,
        'amount': amount,
        'description': description,
        'receiptPath': receiptObjectKey,
      },
      fallbackMessage: 'Failed to add expense',
    );
  }

  @override
  Future<void> confirmZeroExpenses({
    required String tripId,
  }) async {
    await _sendJson(
      method: 'PUT',
      path: TripManagementEndpointManager.tripZeroExpensesApiEndpoint(tripId),
      fallbackMessage: 'Failed to confirm zero expenses',
    );
  }

  @override
  Future<void> verifyCloseSelfie({
    required String tripId,
    required String selfiePath,
  }) async {
    final contentType = _contentTypeForPath(selfiePath);
    final upload = await _requestUploadUrl(
      path: TripManagementEndpointManager.tripCloseSelfieUploadUrlApiEndpoint(
        tripId,
      ),
      contentType: contentType,
      fallbackMessage: 'Failed to create close selfie upload URL',
    );

    await _uploadFileToS3(
      uploadUrl: upload.uploadUrl,
      file: File(selfiePath),
      contentType: contentType,
    );

    await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripCloseSelfieVerifyApiEndpoint(
        tripId,
      ),
      body: {
        'selfiePath': upload.objectKey,
        'deferOtpEmail': true,
      },
      fallbackMessage: 'Failed to verify close selfie',
    );
  }

  @override
  Future<void> submitClosureEvidence({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    final endOdoKey = await _uploadEvidenceFile(
      tripId: tripId,
      evidenceType: TripEvidenceType.endOdometer,
      localPath: request.endOdometerPhotoPath,
    );
    final vehicleKeys = request.vehiclePhotos == null
        ? null
        : await _uploadVehiclePhotoSet(
            tripId: tripId,
            photos: request.vehiclePhotos!,
            front: TripEvidenceType.vehicleFront,
            back: TripEvidenceType.vehicleBack,
            left: TripEvidenceType.vehicleLeft,
            right: TripEvidenceType.vehicleRight,
          );
    final body = CloseTripRequest(
      endOdometerReading: request.endOdometerReading,
      endOdometerPhotoPath: endOdoKey,
      vehiclePhotos: vehicleKeys,
      gpsDistanceKm: request.gpsDistanceKm,
      gpsSignalPoor: request.gpsSignalPoor,
      driverExplanation: request.driverExplanation,
      location: request.location,
      legIndex: request.legIndex,
    ).toClosureEvidenceJson();

    await _sendJson(
      method: 'PUT',
      path: TripManagementEndpointManager.tripClosureEvidenceApiEndpoint(
        tripId,
      ),
      body: body,
      fallbackMessage: 'Failed to save closure evidence',
    );
  }

  @override
  Future<ClosureOtpDispatchResult> requestClosureOtp({
    required String tripId,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripClosureOtpApiEndpoint(tripId),
      fallbackMessage: 'Failed to request closure OTP email',
    );
    return ClosureOtpDispatchResult.fromJson(_dataMap(decoded));
  }

  @override
  Future<CloseTripResult> closeTrip({
    required String tripId,
    required CloseTripRequest request,
  }) async {
    final Map<String, dynamic> body;
    if (request.staged) {
      body = request.toStagedCloseJson();
    } else {
      final endOdoKey = await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: TripEvidenceType.endOdometer,
        localPath: request.endOdometerPhotoPath,
      );
      final vehicleKeys = request.vehiclePhotos == null
          ? null
          : await _uploadVehiclePhotoSet(
              tripId: tripId,
              photos: request.vehiclePhotos!,
              front: TripEvidenceType.vehicleFront,
              back: TripEvidenceType.vehicleBack,
              left: TripEvidenceType.vehicleLeft,
              right: TripEvidenceType.vehicleRight,
            );
      body = CloseTripRequest(
        endOdometerReading: request.endOdometerReading,
        endOdometerPhotoPath: endOdoKey,
        vehiclePhotos: vehicleKeys,
        otp: request.otp,
        gpsDistanceKm: request.gpsDistanceKm,
        gpsSignalPoor: request.gpsSignalPoor,
        driverExplanation: request.driverExplanation,
        confirmZeroExpenses: request.confirmZeroExpenses,
        location: request.location,
        legIndex: request.legIndex,
      ).toJson();
    }

    final decoded = await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripClosingApiEndpoint(tripId),
      body: body,
      fallbackMessage: 'Unable to close trip',
      mapBadRequestToWrongOtp: true,
    );

    final data = _dataMap(decoded);
    // Live API returns the closed trip as `data` itself; older/dummy shape used
    // `data.trip` plus optional payout fields beside it.
    final nested = data['trip'];
    final Map<String, dynamic> tripJson;
    if (nested is Map<String, dynamic>) {
      tripJson = nested;
    } else if (data['id'] is String) {
      tripJson = data;
    } else {
      debugPrint(
        'Error [trips/close] invalid response shape keys=${data.keys.toList()}',
      );
      throw const ServerException('Invalid close-trip response');
    }

    final trip = TripModel.fromJson(tripJson).toEntity();
    final hold = TripPayoutHoldStatus.fromApi(
      data['payoutHoldStatus'] as String? ?? trip.payoutHoldStatus.apiValue,
    );
    final explanationRequired = data['explanationRequired'] as bool? ??
        hold == TripPayoutHoldStatus.held;
    final rawCredit = _asDouble(data['walletCreditAmount']) ??
        trip.walletCreditAmount ??
        0;
    // Frozen/hold amounts must not be treated as wallet credits in the app.
    final held = hold == TripPayoutHoldStatus.held || explanationRequired;
    final credit = held ? 0.0 : rawCredit;

    return CloseTripResult(
      trip: trip,
      walletCreditAmount: credit,
      newWalletBalance: held ? null : _asDouble(data['newWalletBalance']),
      durationLabel: data['durationLabel'] as String?,
      payoutHoldStatus: hold,
      explanationRequired: explanationRequired,
      odometerDistanceKm: _asDouble(data['odometerDistanceKm']),
      gpsDistanceKm: _asDouble(data['gpsDistanceKm']),
      discrepancyPercent: _asDouble(data['discrepancyPercent']),
    );
  }

  @override
  Future<DiscrepancyExplanationResult> submitDiscrepancyExplanation({
    required String tripId,
    required String driverExplanation,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: TripManagementEndpointManager.tripDiscrepancyExplanationApiEndpoint(
        tripId,
      ),
      body: {'driverExplanation': driverExplanation},
      fallbackMessage: 'Unable to submit discrepancy explanation',
    );

    final data = _dataMap(decoded);
    return DiscrepancyExplanationResult(
      tripId: data['tripId'] as String? ?? tripId,
      driverExplanation:
          data['driverExplanation'] as String? ?? driverExplanation,
      payoutHoldStatus: TripPayoutHoldStatus.fromApi(
        data['payoutHoldStatus'] as String?,
      ),
    );
  }

  @override
  Future<String> uploadLocalEvidenceFile({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String localPath,
  }) {
    return _uploadEvidenceFile(
      tripId: tripId,
      evidenceType: evidenceType,
      localPath: localPath,
      enqueueOnNetworkFailure: false,
    );
  }

  Future<String> _uploadEvidenceFile({
    required String tripId,
    required TripEvidenceType evidenceType,
    required String localPath,
    bool enqueueOnNetworkFailure = true,
  }) async {
    final path = localPath.trim();
    if (path.isEmpty) {
      throw const ServerException('Evidence photo path is required');
    }
    // Already an S3 object key from a prior evidence upload-url.
    if (path.startsWith('trip-evidence/')) return path;
    if (path.startsWith('trip-start-selfies/') ||
        path.startsWith('trip-end-selfies/')) {
      return path;
    }
    // Legacy / UUID-only keys without path separators.
    if (!path.contains('/') && !path.contains('\\') && !path.contains('.')) {
      return path;
    }

    try {
      final contentType = _contentTypeForPath(path);
      final upload = await requestEvidenceUploadUrl(
        tripId: tripId,
        evidenceType: evidenceType,
        contentType: contentType,
      );
      await _uploadFileToS3(
        uploadUrl: upload.uploadUrl,
        file: File(path),
        contentType: contentType,
      );
      return upload.objectKey;
    } on NetworkException {
      if (enqueueOnNetworkFailure) {
        await _enqueueEvidenceQuietly(
          tripId: tripId,
          localPath: path,
          evidenceType: evidenceType,
        );
      }
      rethrow;
    } on TimeoutException {
      if (enqueueOnNetworkFailure) {
        await _enqueueEvidenceQuietly(
          tripId: tripId,
          localPath: path,
          evidenceType: evidenceType,
        );
      }
      throw const NetworkException('Request timed out');
    }
  }

  Future<void> _enqueueEvidenceQuietly({
    required String tripId,
    required String localPath,
    required TripEvidenceType evidenceType,
  }) async {
    try {
      await EvidenceUploadQueue.instance.enqueueUpload(
        tripId: tripId,
        localPath: localPath,
        evidenceType: evidenceType.name,
      );
    } catch (e, st) {
      debugPrint('Evidence queue enqueue failed: $e\n$st');
    }
  }

  Future<List<CustomChecklistItemCompletion>> _uploadCustomChecklistPhotos({
    required String tripId,
    required List<CustomChecklistItemCompletion> items,
  }) async {
    final resolved = <CustomChecklistItemCompletion>[];
    for (final item in items) {
      final path = item.photoPath?.trim();
      if (item.type == CustomChecklistItemType.photo &&
          item.completed &&
          path != null &&
          path.isNotEmpty) {
        final key = await _uploadEvidenceFile(
          tripId: tripId,
          evidenceType: TripEvidenceType.customStep,
          localPath: path,
        );
        resolved.add(item.copyWith(photoPath: key));
      } else {
        resolved.add(item);
      }
    }
    return resolved;
  }

  Future<VehiclePhotoSet> _uploadVehiclePhotoSet({
    required String tripId,
    required VehiclePhotoSet photos,
    required TripEvidenceType front,
    required TripEvidenceType back,
    required TripEvidenceType left,
    required TripEvidenceType right,
  }) async {
    return VehiclePhotoSet(
      front: await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: front,
        localPath: photos.front,
      ),
      back: await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: back,
        localPath: photos.back,
      ),
      left: await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: left,
        localPath: photos.left,
      ),
      right: await _uploadEvidenceFile(
        tripId: tripId,
        evidenceType: right,
        localPath: photos.right,
      ),
    );
  }

  Future<TripUploadUrlModel> _requestUploadUrl({
    required String path,
    required String contentType,
    required String fallbackMessage,
  }) async {
    final decoded = await _sendJson(
      method: 'POST',
      path: path,
      body: {'contentType': contentType},
      fallbackMessage: fallbackMessage,
    );
    final model = TripUploadUrlModel.fromJson(_dataMap(decoded));
    if (model.objectKey.isEmpty || model.uploadUrl.isEmpty) {
      throw const ServerException('Invalid upload URL response');
    }
    return model;
  }

  Future<void> _uploadFileToS3({
    required String uploadUrl,
    required File file,
    required String contentType,
  }) async {
    try {
      if (!await file.exists()) {
        throw const ServerException('Image file is missing');
      }
      final length = await file.length();
      final request = http.StreamedRequest('PUT', Uri.parse(uploadUrl))
        ..headers['Content-Type'] = contentType
        ..contentLength = length;

      file.openRead().listen(
        request.sink.add,
        onError: request.sink.addError,
        onDone: request.sink.close,
        cancelOnError: true,
      );

      final streamed = await _client.send(request);
      final response = await http.Response.fromStream(streamed);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        // Temporary: surface storage failures while wiring close/start selfies.
        debugPrint(
          'Error [trips/S3 PUT] status=${response.statusCode} '
          'body=${response.body.length > 400 ? response.body.substring(0, 400) : response.body}',
        );
        throw const ServerException('Failed to upload file to storage');
      }
    } on ServerException catch (e) {
      debugPrint('Error [trips/S3 PUT] ${e.message}');
      rethrow;
    } on SocketException catch (e) {
      debugPrint('Error [trips/S3 PUT] SocketException: ${e.message}');
      throw const NetworkException();
    } on http.ClientException catch (e) {
      debugPrint('Error [trips/S3 PUT] ClientException: ${e.message}');
      throw const NetworkException();
    } catch (e) {
      debugPrint('Error [trips/S3 PUT] unexpected: $e');
      throw const NetworkException();
    }
  }

  Future<Map<String, dynamic>> _sendJson({
    required String method,
    required String path,
    Map<String, dynamic>? body,
    required String fallbackMessage,
    bool mapBadRequestToWrongOtp = false,
  }) async {
    final token = await _tokens.readAccessBearer();
    if (token == null || token.isEmpty) {
      debugPrint('Error [trips/$method $path] missing access token');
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
          ? jsonDecode(response.body) as Map<String, dynamic>
          : <String, dynamic>{};

      final message = _errorMessage(decoded) ??
          decoded['message'] as String? ??
          fallbackMessage;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return decoded;
      }

      // Temporary: console visibility for API errors during development.
      debugPrint(
        'Error [trips/$method $path] status=${response.statusCode} message=$message',
      );

      final details = _errorDetails(decoded);
      if (response.statusCode == 401) {
        throw UnauthorizedException(message);
      }
      if (response.statusCode == 409) {
        throw ConflictException(message, details);
      }
      if (response.statusCode == 400 || response.statusCode == 422) {
        // Only treat OTP-shaped 400s as wrong OTP; other close validation
        // errors (odometer, selfie, evidence) must surface as ServerException.
        if (mapBadRequestToWrongOtp && _isOtpValidationMessage(message)) {
          throw WrongOtpException(message);
        }
        throw ServerException(message, details);
      }
      throw ServerException(message, details);
    } on UnauthorizedException {
      rethrow;
    } on ConflictException {
      rethrow;
    } on WrongOtpException {
      rethrow;
    } on ServerException {
      rethrow;
    } on FormatException catch (e) {
      debugPrint('Error [trips/$method $path] FormatException: $e');
      throw const ServerException('Invalid response from server');
    } on SocketException catch (e) {
      debugPrint('Error [trips/$method $path] SocketException: ${e.message}');
      throw const NetworkException();
    } on http.ClientException catch (e) {
      debugPrint('Error [trips/$method $path] ClientException: ${e.message}');
      throw const NetworkException();
    } catch (e) {
      debugPrint('Error [trips/$method $path] unexpected: $e');
      throw const NetworkException();
    }
  }

  Map<String, dynamic> _dataMap(Map<String, dynamic> decoded) {
    final data = decoded['data'];
    if (data is Map<String, dynamic>) return data;
    return decoded;
  }

  String? _errorMessage(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      return error['message'] as String?;
    }
    return null;
  }

  Map<String, dynamic>? _errorDetails(Map<String, dynamic> decoded) {
    final error = decoded['error'];
    if (error is Map<String, dynamic>) {
      final details = error['details'];
      if (details is Map) return Map<String, dynamic>.from(details);
    }
    return null;
  }

  String _contentTypeForPath(String path) {
    final lower = path.toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }

  bool _isOtpValidationMessage(String message) {
    final lower = message.toLowerCase();
    return lower.contains('otp') || lower.contains('incorrect code');
  }

  double? _asDouble(Object? value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value);
    return null;
  }
}
