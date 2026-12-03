import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';

/// Local secure flags + token access for the document / splash flow.
///
/// Token persistence is delegated to [TokenManager].
abstract class OnboardingLocalDataSource implements OnboardingTokenRepository {
  TokenManager get tokens;

  Future<bool> isDocumentUploaded(DocumentType type);

  Future<void> setDocumentUploaded(DocumentType type, {required bool value});

  Future<bool> isOnboardingCompleted();

  Future<void> setOnboardingCompleted({required bool value});

  Future<bool> isVehicleDetailsSaved();

  Future<void> setVehicleDetailsSaved({required bool value});

  Future<bool> isOperatingLocationSaved();

  Future<void> setOperatingLocationSaved({required bool value});

  Future<bool> isBankDetailsSaved();

  Future<void> setBankDetailsSaved({required bool value});

  Future<bool> isBankDetailsSkipped();

  Future<void> setBankDetailsSkipped({required bool value});

  /// `true` after the mandatory onboarding profile selfie was uploaded.
  Future<bool> isProfilePictureUploaded();

  Future<void> setProfilePictureUploaded({required bool value});

  /// `true` after residential address was saved during onboarding.
  Future<bool> isAddressSubmitted();

  Future<void> setAddressSubmitted({required bool value});

  Future<bool> isLogged();

  Future<void> setLogged({required bool value});

  Future<String?> readAccessToken();

  Future<String?> readRefreshToken();

  /// Mirrors [status] into local flags used for offline splash resume.
  Future<void> syncFromOnboardingStatus(OnboardingStatus status);

  /// Drops vehicle / location / document / bank step flags.
  ///
  /// Keeps [isOnboardingCompleted] and auth tokens. Used after approval so
  /// splash resumes from the completed flag instead of stale step gates.
  Future<void> clearOnboardingProgressFlags();

  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  });

  /// Clears tokens + progress flags and marks [isLogged] false.
  Future<void> clearSession();
}

class OnboardingLocalDataSourceImpl implements OnboardingLocalDataSource {
  OnboardingLocalDataSourceImpl(
    SecureStorageService storage, {
    TokenManager? tokenManager,
  })  : _storage = storage,
        tokens = tokenManager ?? TokenManager(storage);

  final SecureStorageService _storage;

  @override
  final TokenManager tokens;

  @override
  Future<void> saveOnBoardingToken(String token) =>
      tokens.saveOnboardingToken(token);

  @override
  Future<void> saveOnboardingSession({
    required String onboardingToken,
    required String refreshToken,
  }) =>
      tokens.saveOnboardingSession(
        onboardingToken: onboardingToken,
        refreshToken: refreshToken,
      );

  @override
  Future<String?> readOnBoardingToken() => tokens.readOnboardingToken();

  @override
  Future<void> clearOnBoardingToken() => tokens.clearOnboardingToken();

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
  Future<bool> isBankDetailsSaved() =>
      _storage.readBool(StorageKeys.bankDetailsSaved);

  @override
  Future<void> setBankDetailsSaved({required bool value}) =>
      _storage.writeBool(StorageKeys.bankDetailsSaved, value);

  @override
  Future<bool> isBankDetailsSkipped() =>
      _storage.readBool(StorageKeys.bankDetailsSkipped);

  @override
  Future<void> setBankDetailsSkipped({required bool value}) =>
      _storage.writeBool(StorageKeys.bankDetailsSkipped, value);

  @override
  Future<bool> isProfilePictureUploaded() =>
      _storage.readBool(_didProfileUpdatedKey);

  @override
  Future<void> setProfilePictureUploaded({required bool value}) =>
      _storage.writeBool(_didProfileUpdatedKey, value);

  @override
  Future<bool> isAddressSubmitted() =>
      _storage.readBool(StorageKeys.isAddressSubmitted);

  @override
  Future<void> setAddressSubmitted({required bool value}) =>
      _storage.writeBool(StorageKeys.isAddressSubmitted, value);

  @override
  Future<bool> isLogged() => tokens.isLogged();

  @override
  Future<void> setLogged({required bool value}) =>
      tokens.setLogged(value: value);

  @override
  Future<String?> readAccessToken() => tokens.readAccessToken();

  @override
  Future<String?> readRefreshToken() => tokens.readRefreshToken();

  @override
  Future<void> syncFromOnboardingStatus(OnboardingStatus status) async {
    if (status.hasSessionTokens) {
      await tokens.saveDriverSession(
        accessToken: status.accessToken!,
        refreshToken: status.refreshToken!,
      );
    }

    // Approved / active: keep only the completed flag + session tokens.
    if (status.isApproved) {
      await setOnboardingCompleted(value: true);
      await clearOnboardingProgressFlags();
      await tokens.clearOnboardingToken();
      return;
    }

    await setAddressSubmitted(value: status.addressCompleted);
    await setVehicleDetailsSaved(value: status.vehicle != null);
    await setOperatingLocationSaved(value: status.location != null);

    for (final type in DocumentType.values) {
      final items = status.documents
          .where((d) => d.uiDocumentType == type)
          .toList();
      final uploaded = items.isNotEmpty && items.every(_isDocSideDone);
      await setDocumentUploaded(type, value: uploaded);
    }

    // Docs submitted (pending review / rejected) — home shell offline, but
    // keep step flags so bank / resume gates still work while onboarding.
    await setOnboardingCompleted(value: status.shouldShowHomeShell);

    // Onboarding bearer is only for the pending flow — drop after approval.
    await tokens.discardOnboardingTokenIfApproved(status);
  }

  @override
  Future<void> clearOnboardingProgressFlags() async {
    await setVehicleDetailsSaved(value: false);
    await setOperatingLocationSaved(value: false);
    await setBankDetailsSaved(value: false);
    await setBankDetailsSkipped(value: false);
    await setProfilePictureUploaded(value: false);
    await setAddressSubmitted(value: false);
    for (final type in DocumentType.values) {
      await setDocumentUploaded(type, value: false);
    }
  }

  @override
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  }) =>
      tokens.saveDriverSession(
        accessToken: accessToken,
        refreshToken: refreshToken,
      );

  @override
  Future<void> clearSession() async {
    await tokens.clearAllTokens();
    await setOnboardingCompleted(value: false);
    await clearOnboardingProgressFlags();
  }

  /// Kept inside onboardings so this feature does not touch [StorageKeys].
  static const String _didProfileUpdatedKey = 'didProfileUpdated';

  bool _isDocSideDone(DocumentChecklistItem item) {
    switch (item.status) {
      case DocumentChecklistStatus.uploaded:
      case DocumentChecklistStatus.reUploaded:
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
