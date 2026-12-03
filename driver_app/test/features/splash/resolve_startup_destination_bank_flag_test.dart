import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/storage/secure_storage_service.dart';
import 'package:driver_app/core/storage/token_manager.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/home/domain/repositories/onboarding_status_repository.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';
import 'package:driver_app/features/splash/domain/usecases/resolve_startup_destination_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeLocal implements OnboardingLocalDataSource {
  _FakeLocal({
    this.loggedIn = false,
    this.onboardingToken,
    this.accessToken,
    this.onboardingCompleted = false,
    this.bankDetailsSaved = false,
    this.bankDetailsSkipped = false,
  });

  bool loggedIn;
  String? onboardingToken;
  String? accessToken;
  bool onboardingCompleted;
  bool bankDetailsSaved;
  bool bankDetailsSkipped;
  bool profilePictureUploaded = true;
  bool vehicleSaved = false;
  bool locationSaved = false;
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
  Future<bool> isBankDetailsSaved() async => bankDetailsSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async =>
      bankDetailsSaved = value;

  @override
  Future<bool> isBankDetailsSkipped() async => bankDetailsSkipped;

  @override
  Future<void> setBankDetailsSkipped({required bool value}) async =>
      bankDetailsSkipped = value;

  @override
  Future<bool> isProfilePictureUploaded() async => profilePictureUploaded;

  @override
  Future<bool> isAddressSubmitted() async => true;

  @override
  Future<void> setAddressSubmitted({required bool value}) async {}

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
    if (status.isApproved) {
      onboardingCompleted = true;
      await clearOnboardingProgressFlags();
      onboardingToken = null;
    } else if (status.shouldShowHomeShell) {
      onboardingCompleted = true;
    }
  }

  @override
  Future<void> clearOnboardingProgressFlags() async {
    bankDetailsSaved = false;
    bankDetailsSkipped = false;
    profilePictureUploaded = false;
    vehicleSaved = false;
    locationSaved = false;
    for (final type in DocumentType.values) {
      documents[type] = false;
    }
  }

  @override
  Future<void> saveDriverSession({
    required String accessToken,
    required String refreshToken,
  }) async {
    this.accessToken = accessToken;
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

  @override
  Future<Either<Failure, OnboardingStatus>> getStatus() async => result;
}

ResolveStartupDestinationUseCase _useCase({
  required _FakeLocal local,
  required Either<Failure, OnboardingStatus> statusResult,
}) {
  return ResolveStartupDestinationUseCase(
    local: local,
    getOnboardingStatus: GetOnboardingStatusUseCase(
      _FakeStatusRepository(statusResult),
    ),
  );
}

void main() {
  test('completed session without onboarding token goes home even if bank flag false',
      () async {
    final local = _FakeLocal(
      loggedIn: true,
      accessToken: 'access',
      onboardingCompleted: true,
      bankDetailsSaved: false,
    );

    final destination = await _useCase(
      local: local,
      statusResult: const Left(NetworkFailure()),
    )();

    expect(destination, isA<GoToHome>());
  });

  test('docs submitted with bank saved routes to home', () async {
    final local = _FakeLocal(
      loggedIn: true,
      accessToken: 'access',
      onboardingCompleted: true,
      bankDetailsSaved: true,
    );

    final destination = await _useCase(
      local: local,
      statusResult: const Left(NetworkFailure()),
    )();

    expect(destination, isA<GoToHome>());
  });

  test('remote pending review without bank still routes to bank', () async {
    final local = _FakeLocal(
      onboardingToken: 'onboard',
      bankDetailsSaved: false,
    );

    final destination = await _useCase(
      local: local,
      statusResult: Right(
        OnboardingStatus(
          driverId: 'd1',
          summaryStatus: OnboardingSummaryStatus.pending,
          status: OnboardingDriverStatus.pendingReview,
          nextStep: 'UNDER_REVIEW',
          documents: const [],
        ),
      ),
    )();

    expect(destination, isA<GoToBankDetails>());
  });

  test('remote pending review with bank skipped routes to home', () async {
    final local = _FakeLocal(
      onboardingToken: 'onboard',
      bankDetailsSaved: false,
      bankDetailsSkipped: true,
    );

    final destination = await _useCase(
      local: local,
      statusResult: Right(
        OnboardingStatus(
          driverId: 'd1',
          summaryStatus: OnboardingSummaryStatus.pending,
          status: OnboardingDriverStatus.pendingReview,
          nextStep: 'UNDER_REVIEW',
          documents: const [],
        ),
      ),
    )();

    expect(destination, isA<GoToHome>());
  });

  test('remote approved clears onboarding token and routes to home', () async {
    final local = _FakeLocal(
      onboardingToken: 'onboard',
      bankDetailsSaved: false,
    );

    final destination = await _useCase(
      local: local,
      statusResult: Right(
        OnboardingStatus(
          driverId: 'd1',
          summaryStatus: OnboardingSummaryStatus.approved,
          status: OnboardingDriverStatus.approved,
          nextStep: 'COMPLETE',
          documents: const [],
        ),
      ),
    )();

    expect(destination, isA<GoToHome>());
    expect(local.onboardingToken, isNull);
    expect(local.onboardingCompleted, isTrue);
    expect(local.bankDetailsSaved, isFalse);
  });
}
