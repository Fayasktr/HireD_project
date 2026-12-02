import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/home/domain/repositories/onboarding_status_repository.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';
import 'package:driver_app/features/splash/domain/usecases/resolve_startup_destination_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

/// Mirrors [OnboardingLocalDataSourceImpl.syncFromOnboardingStatus] for tests.
class _FakeLocal implements OnboardingLocalDataSource {
  _FakeLocal({
    this.loggedIn = false,
    this.onboardingToken,
    this.accessToken,
    this.profilePictureUploaded = false,
    this.addressSubmitted = true,
    this.vehicleSaved = false,
    this.locationSaved = false,
    this.onboardingCompleted = false,
    this.bankSaved = false,
  });

  bool loggedIn;
  String? onboardingToken;
  String? accessToken;
  bool onboardingCompleted;
  bool profilePictureUploaded;
  bool addressSubmitted;
  bool vehicleSaved;
  bool locationSaved;
  bool bankSaved;
  int syncCalls = 0;
  final Map<DocumentType, bool> documents = {
    for (final type in DocumentType.values) type: false,
  };

  @override
  TokenManager get tokens => TokenManager(SecureStorageService());

  @override
  Future<bool> isLogged() async => loggedIn;

  @override
  Future<void> setLogged({required bool value}) async => loggedIn = value;

  @override
  Future<String?> readOnBoardingToken() async => onboardingToken;

  @override
  Future<void> saveOnBoardingToken(String token) async =>
      onboardingToken = token;

  @override
  Future<void> saveOnboardingSession({
    required String onboardingToken,
    required String refreshToken,
  }) async {
    this.onboardingToken = onboardingToken;
  }

  @override
  Future<void> clearOnBoardingToken() async => onboardingToken = null;

  @override
  Future<String?> readAccessToken() async => accessToken;

  @override
  Future<String?> readRefreshToken() async => null;

  @override
  Future<bool> isOnboardingCompleted() async => onboardingCompleted;

  @override
  Future<void> setOnboardingCompleted({required bool value}) async =>
      onboardingCompleted = value;

  @override
  Future<bool> isProfilePictureUploaded() async => profilePictureUploaded;

  @override
  Future<bool> isAddressSubmitted() async => addressSubmitted;

  @override
  Future<void> setAddressSubmitted({required bool value}) async =>
      addressSubmitted = value;

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async =>
      profilePictureUploaded = value;

  @override
  Future<bool> isVehicleDetailsSaved() async => vehicleSaved;

  @override
  Future<void> setVehicleDetailsSaved({required bool value}) async =>
      vehicleSaved = value;

  @override
  Future<bool> isOperatingLocationSaved() async => locationSaved;

  @override
  Future<void> setOperatingLocationSaved({required bool value}) async =>
      locationSaved = value;

  @override
  Future<bool> isBankDetailsSaved() async => bankSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async =>
      bankSaved = value;

  bool bankSkipped = false;

  @override
  Future<bool> isBankDetailsSkipped() async => bankSkipped;

  @override
  Future<void> setBankDetailsSkipped({required bool value}) async =>
      bankSkipped = value;

  @override
  Future<void> clearOnboardingProgressFlags() async {
    vehicleSaved = false;
    locationSaved = false;
    bankSaved = false;
    profilePictureUploaded = false;
    addressSubmitted = false;
    for (final type in DocumentType.values) {
      documents[type] = false;
    }
  }

  @override
  Future<bool> isDocumentUploaded(DocumentType type) async =>
      documents[type] ?? false;

  @override
  Future<void> setDocumentUploaded(
    DocumentType type, {
    required bool value,
  }) async =>
      documents[type] = value;

  @override
  Future<void> syncFromOnboardingStatus(OnboardingStatus status) async {
    syncCalls++;
    if (status.hasSessionTokens) {
      accessToken = status.accessToken;
      loggedIn = true;
    }

    if (status.isApproved) {
      onboardingCompleted = true;
      await clearOnboardingProgressFlags();
      onboardingToken = null;
      return;
    }

    addressSubmitted = status.addressCompleted;
    vehicleSaved = status.vehicle != null;
    locationSaved = status.location != null;

    for (final type in DocumentType.values) {
      final items =
          status.documents.where((d) => d.uiDocumentType == type).toList();
      final uploaded = items.isNotEmpty &&
          items.every(
            (d) =>
                d.status == DocumentChecklistStatus.uploaded ||
                d.status == DocumentChecklistStatus.reUploaded ||
                d.status == DocumentChecklistStatus.pendingReview ||
                d.status == DocumentChecklistStatus.approved,
          );
      documents[type] = uploaded;
    }

    onboardingCompleted = status.shouldShowHomeShell;
  }

  @override
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  }) async {
    this.accessToken = accessToken;
    loggedIn = true;
  }

  @override
  Future<void> clearSession() async {
    loggedIn = false;
    onboardingToken = null;
    accessToken = null;
    onboardingCompleted = false;
    await clearOnboardingProgressFlags();
  }
}

class _FakeStatusRepository implements OnboardingStatusRepository {
  _FakeStatusRepository(this.result);

  Either<Failure, OnboardingStatus> result;
  int callCount = 0;

  @override
  Future<Either<Failure, OnboardingStatus>> getStatus() async {
    callCount++;
    return result;
  }
}

OnboardingStatus _pendingStatus({
  String? nextStep,
  VehicleDetails? vehicle,
  OperatingLocation? location,
  bool addressCompleted = true,
  List<DocumentChecklistItem> documents = const [],
}) {
  return OnboardingStatus(
    driverId: 'd1',
    summaryStatus: OnboardingSummaryStatus.pending,
    status: OnboardingDriverStatus.pendingOnboarding,
    nextStep: nextStep ?? 'UPLOAD_VEHICLE',
    vehicle: vehicle,
    location: location,
    addressCompleted: addressCompleted,
    documents: documents,
  );
}

OnboardingStatus _activeStatus() {
  return const OnboardingStatus(
    driverId: 'd1',
    summaryStatus: OnboardingSummaryStatus.approved,
    status: OnboardingDriverStatus.approved,
    nextStep: 'COMPLETE',
    documents: [],
  );
}

ResolveStartupDestinationUseCase _useCase({
  required _FakeLocal local,
  required Either<Failure, OnboardingStatus> statusResult,
  _FakeStatusRepository? repository,
}) {
  final repo = repository ?? _FakeStatusRepository(statusResult);
  return ResolveStartupDestinationUseCase(
    local: local,
    getOnboardingStatus: GetOnboardingStatusUseCase(repo),
  );
}

void main() {
  group('signed-in ACTIVE / ready', () {
    test('access token + onboardingCompleted routes to home', () async {
      final local = _FakeLocal(
        loggedIn: true,
        accessToken: 'access',
        onboardingCompleted: true,
        profilePictureUploaded: false,
        vehicleSaved: false,
      );
      final repo = _FakeStatusRepository(const Left(NetworkFailure()));

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
        repository: repo,
      )();

      expect(destination, isA<GoToHome>());
      expect(repo.callCount, 0);
    });

    test('onboarding token + API ACTIVE syncs and routes to home', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: false,
        vehicleSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(_activeStatus()),
      )();

      expect(destination, isA<GoToHome>());
      expect(local.onboardingToken, isNull);
      expect(local.onboardingCompleted, isTrue);
      expect(local.syncCalls, 1);
    });

    test(
      'access token incomplete local but API ACTIVE prefers API → home',
      () async {
        final local = _FakeLocal(
          loggedIn: true,
          accessToken: 'access',
          onboardingCompleted: false,
          profilePictureUploaded: false,
          vehicleSaved: false,
        );

        final destination = await _useCase(
          local: local,
          statusResult: Right(_activeStatus()),
        )();

        expect(destination, isA<GoToHome>());
        expect(local.onboardingCompleted, isTrue);
        expect(local.syncCalls, 1);
      },
    );
  });

  group('incomplete onboarding resume from API nextStep', () {
    test('routes to profile picture when local flag is false', () async {
      final local = _FakeLocal(
        loggedIn: true,
        accessToken: 'access',
        profilePictureUploaded: false,
        vehicleSaved: true,
        locationSaved: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToProfilePicture>());
    });

    test('skips profile picture when local flag is true', () async {
      final local = _FakeLocal(
        loggedIn: true,
        accessToken: 'access',
        profilePictureUploaded: true,
        vehicleSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToVehicleDetails>());
    });

    test('remote pending onboarding still requires local profile flag', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(_pendingStatus()),
      )();

      expect(destination, isA<GoToProfilePicture>());
    });

    test('routes to address when addressCompleted is false', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        addressSubmitted: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(
          _pendingStatus(
            nextStep: 'UPLOAD_VEHICLE',
            addressCompleted: false,
          ),
        ),
      )();

      expect(destination, isA<GoToAddressDetails>());
    });

    test('offline resume uses isAddressSubmitted before vehicle', () async {
      final local = _FakeLocal(
        loggedIn: true,
        accessToken: 'access',
        profilePictureUploaded: true,
        addressSubmitted: false,
        vehicleSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToAddressDetails>());
    });

    test('nextStep VEHICLE resumes vehicle details', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(_pendingStatus(nextStep: 'UPLOAD_VEHICLE')),
      )();

      expect(destination, isA<GoToVehicleDetails>());
    });

    test('nextStep LOCATION resumes operating location', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        vehicleSaved: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(
          _pendingStatus(
            nextStep: 'UPLOAD_LOCATION',
            vehicle: const VehicleDetails(
              vehicleType: VehicleType.car,
              vehicleNumber: 'KA01AB1234',
            ),
          ),
        ),
      )();

      expect(destination, isA<GoToOperatingLocation>());
      expect(local.vehicleSaved, isTrue);
      expect(local.locationSaved, isFalse);
    });

    test('nextStep DOCUMENT resumes document onboarding', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(
          _pendingStatus(
            nextStep: 'UPLOAD_DOCUMENTS',
            vehicle: const VehicleDetails(
              vehicleType: VehicleType.car,
              vehicleNumber: 'KA01AB1234',
            ),
            location: const OperatingLocation(zone: 'N', pincode: '560001'),
            documents: const [
              DocumentChecklistItem(
                documentType: DriverDocumentType.drivingLicence,
                side: 'FRONT',
                status: DocumentChecklistStatus.missing,
              ),
            ],
          ),
        ),
      )();

      expect(destination, isA<GoToDocumentOnboarding>());
      final docs = destination as GoToDocumentOnboarding;
      expect(docs.initialType, DocumentType.drivingLicence);
      expect(docs.openConsent, isFalse);
    });

    test('nextStep BANK resumes bank details', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        bankSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(_pendingStatus(nextStep: 'ADD_BANK_DETAILS')),
      )();

      expect(destination, isA<GoToBankDetails>());
    });
  });

  group('local flag fallback when API unavailable', () {
    test('no session routes to sign-in', () async {
      final local = _FakeLocal();

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToSignUp>());
    });

    test('onboarding token + network failure uses local vehicle flag', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        vehicleSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToVehicleDetails>());
    });

    test('onboarding token + network failure uses local location flag', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        vehicleSaved: true,
        locationSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(NetworkFailure()),
      )();

      expect(destination, isA<GoToOperatingLocation>());
    });

    test('unauthorized clears session and routes to sign-in', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        loggedIn: true,
        accessToken: 'stale',
        profilePictureUploaded: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: const Left(UnauthorizedFailure('expired')),
      )();

      expect(destination, isA<GoToSignUp>());
      expect(local.loggedIn, isFalse);
      expect(local.onboardingToken, isNull);
    });
  });

  group('API vs local mismatch prefers API and updates local', () {
    test('API has vehicle while local flag false → sync + location next',
        () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        vehicleSaved: false,
        locationSaved: false,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(
          _pendingStatus(
            nextStep: 'UPLOAD_LOCATION',
            vehicle: const VehicleDetails(
              vehicleType: VehicleType.car,
              vehicleNumber: 'KA01AB1234',
            ),
          ),
        ),
      )();

      expect(local.vehicleSaved, isTrue);
      expect(local.locationSaved, isFalse);
      expect(local.syncCalls, 1);
      expect(destination, isA<GoToOperatingLocation>());
    });

    test('API missing vehicle while local flag true → sync + vehicle',
        () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
        vehicleSaved: true,
        locationSaved: true,
      );

      final destination = await _useCase(
        local: local,
        statusResult: Right(_pendingStatus(nextStep: 'UPLOAD_VEHICLE')),
      )();

      expect(local.vehicleSaved, isFalse);
      expect(local.locationSaved, isFalse);
      expect(destination, isA<GoToVehicleDetails>());
    });

    test('API document progress overwrites stale local doc flags', () async {
      final local = _FakeLocal(
        onboardingToken: 'onboard',
        profilePictureUploaded: true,
      );
      local.documents[DocumentType.drivingLicence] = true;

      final destination = await _useCase(
        local: local,
        statusResult: Right(
          _pendingStatus(
            nextStep: 'UPLOAD_DOCUMENTS',
            vehicle: const VehicleDetails(
              vehicleType: VehicleType.car,
              vehicleNumber: 'KA01AB1234',
            ),
            location: const OperatingLocation(zone: 'N', pincode: '560001'),
            documents: const [
              DocumentChecklistItem(
                documentType: DriverDocumentType.drivingLicence,
                side: 'FRONT',
                status: DocumentChecklistStatus.missing,
              ),
            ],
          ),
        ),
      )();

      expect(local.documents[DocumentType.drivingLicence], isFalse);
      expect(destination, isA<GoToDocumentOnboarding>());
    });
  });
}
