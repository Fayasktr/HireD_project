import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';

/// Local secure flags + onboarding token for the document flow.
abstract class OnboardingLocalDataSource implements OnboardingTokenRepository {
  Future<bool> isDocumentUploaded(DocumentType type);

  Future<void> setDocumentUploaded(DocumentType type, {required bool value});

  Future<bool> isOnboardingCompleted();

  Future<void> setOnboardingCompleted({required bool value});

  Future<bool> isVehicleDetailsSaved();

  Future<void> setVehicleDetailsSaved({required bool value});

  Future<bool> isOperatingLocationSaved();

  Future<void> setOperatingLocationSaved({required bool value});

  /// Mirrors [status] into local flags used for offline splash resume.
  Future<void> syncFromOnboardingStatus(OnboardingStatus status);

  /// Persists driver session JWTs from the activation status response.
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  });

  /// Clears token + progress flags (expired session).
  Future<void> clearSession();
}

class OnboardingLocalDataSourceImpl implements OnboardingLocalDataSource {
  const OnboardingLocalDataSourceImpl(this._storage);

  final SecureStorageService _storage;

  @override
  Future<void> saveOnBoardingToken(String token) =>
      _storage.write(StorageKeys.onBoardingToken, token);

  @override
  Future<String?> readOnBoardingToken() =>
      _storage.read(StorageKeys.onBoardingToken);

  @override
  Future<void> clearOnBoardingToken() =>
      _storage.delete(StorageKeys.onBoardingToken);

  @override
  Future<bool> isDocumentUploaded(DocumentType type) =>
      _storage.readBool(_documentKey(type));

  @override
  Future<void> setDocumentUploaded(
    DocumentType type, {
    required bool value,
  }) =>
      _storage.writeBool(_documentKey(type), value);

  @override
  Future<bool> isOnboardingCompleted() =>
      _storage.readBool(StorageKeys.onboardingCompleted);

  @override
  Future<void> setOnboardingCompleted({required bool value}) =>
      _storage.writeBool(StorageKeys.onboardingCompleted, value);

  @override
  Future<bool> isVehicleDetailsSaved() =>
      _storage.readBool(StorageKeys.vehicleDetailsSaved);

  @override
  Future<void> setVehicleDetailsSaved({required bool value}) =>
      _storage.writeBool(StorageKeys.vehicleDetailsSaved, value);

  @override
  Future<bool> isOperatingLocationSaved() =>
      _storage.readBool(StorageKeys.operatingLocationSaved);

  @override
  Future<void> setOperatingLocationSaved({required bool value}) =>
      _storage.writeBool(StorageKeys.operatingLocationSaved, value);

  @override
  Future<void> syncFromOnboardingStatus(OnboardingStatus status) async {
    await setVehicleDetailsSaved(value: status.vehicle != null);
    await setOperatingLocationSaved(value: status.location != null);

    for (final type in DocumentType.values) {
      final items = status.documents
          .where((d) => d.uiDocumentType == type)
          .toList();
      final uploaded = items.isNotEmpty && items.every(_isDocSideDone);
      await setDocumentUploaded(type, value: uploaded);
    }

    // Once docs are submitted (pending review / rejected / active), stay on
    // the home shell — do not reopen the document onboarding flow offline.
    await setOnboardingCompleted(value: status.shouldShowHomeShell);

    if (status.hasSessionTokens) {
      await saveDriverSession(
        accessToken: status.accessToken!,
        refreshToken: status.refreshToken!,
      );
    }
  }

  @override
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  }) async {
    await _storage.write(StorageKeys.accessToken, accessToken);
    await _storage.write(StorageKeys.refreshToken, refreshToken);
  }

  @override
  Future<void> clearSession() async {
    await clearOnBoardingToken();
    await _storage.delete(StorageKeys.accessToken);
    await _storage.delete(StorageKeys.refreshToken);
    await setOnboardingCompleted(value: false);
    await setVehicleDetailsSaved(value: false);
    await setOperatingLocationSaved(value: false);
    for (final type in DocumentType.values) {
      await setDocumentUploaded(type, value: false);
    }
  }

  bool _isDocSideDone(DocumentChecklistItem item) {
    switch (item.status) {
      case DocumentChecklistStatus.uploaded:
      case DocumentChecklistStatus.pendingReview:
      case DocumentChecklistStatus.approved:
        return true;
      case DocumentChecklistStatus.missing:
      case DocumentChecklistStatus.pendingUpload:
      case DocumentChecklistStatus.rejected:
        return false;
    }
  }

  String _documentKey(DocumentType type) {
    switch (type) {
      case DocumentType.drivingLicence:
        return StorageKeys.documentDrivingLicenceUploaded;
      case DocumentType.aadhaar:
        return StorageKeys.documentAadhaarUploaded;
      case DocumentType.pan:
        return StorageKeys.documentPanUploaded;
      case DocumentType.policeClearance:
        return StorageKeys.documentPccUploaded;
    }
  }
}
