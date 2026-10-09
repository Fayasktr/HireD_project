import 'package:driver_app/core/constants/storage_keys.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_token_repository.dart';

/// Local secure flags + onboarding token for the document flow.
abstract class OnboardingLocalDataSource implements OnboardingTokenRepository {
  Future<bool> isDocumentUploaded(DocumentType type);

  Future<void> setDocumentUploaded(DocumentType type, {required bool value});

  Future<bool> isOnboardingCompleted();

  Future<void> setOnboardingCompleted({required bool value});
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
