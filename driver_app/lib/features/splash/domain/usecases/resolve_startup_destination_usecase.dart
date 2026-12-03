import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/usecases/get_onboarding_status_usecase.dart';
import 'package:driver_app/features/onboardings/data/datasources/onboarding_local_datasource.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';

/// Decides the first screen after splash from status API + local flags.
///
/// Source of truth: `GET /driver-onboarding/status` when a bearer is available.
/// Local flags are an offline resume cache; [OnboardingLocalDataSource.syncFromOnboardingStatus]
/// overwrites them whenever the API succeeds.
///
/// Resume rules:
/// - Not logged in and no onboarding token → sign-in
/// - Onboarding token present (register or pending login) → status API
/// - Logged in + access token + [onboardingCompleted] → home (ACTIVE fast path)
/// - Logged in + access token + incomplete local → status API, then map
/// - API unavailable → local flag order (profile → address → vehicle → location → docs)
/// - Pending onboarding without [didProfileUpdated] → profile picture (app-local)
/// - Docs submitted / review / ACTIVE with onboarding bearer + no bank → bank
class ResolveStartupDestinationUseCase {
  const ResolveStartupDestinationUseCase({
    required this.local,
    required this.getOnboardingStatus,
  });

  final OnboardingLocalDataSource local;
  final GetOnboardingStatusUseCase getOnboardingStatus;

  Future<StartupDestination> call() async {
    final loggedIn = await local.isLogged();
    final onboardingToken = await local.readOnBoardingToken();
    final hasOnboardingToken =
        onboardingToken != null && onboardingToken.isNotEmpty;
    final accessToken = await local.readAccessToken();
    final hasAccessToken = accessToken != null && accessToken.isNotEmpty;

    // Closed during sign-in / sign-up before any session was created.
    if (!loggedIn && !hasOnboardingToken) {
      return const GoToSignUp();
    }

    // Register path or pending onboarding/review login — status API first.
    if (hasOnboardingToken) {
      final remote = await getOnboardingStatus();
      return remote.fold(_onRemoteFailure, _onRemoteSuccess);
    }

    // Logged-in driver with access token and no onboarding bearer.
    if (loggedIn && hasAccessToken) {
      // Fast path: login / prior sync already marked ACTIVE/ready.
      if (await local.isOnboardingCompleted()) {
        return const GoToHome();
      }
      // Stale incomplete flags — prefer status API (access bearer) over local.
      final remote = await getOnboardingStatus();
      return remote.fold(_onRemoteFailure, _onRemoteSuccess);
    }

    // Stale logged-in flag without tokens — force re-auth.
    if (loggedIn) {
      await local.clearSession();
    }
    return const GoToSignUp();
  }

  Future<StartupDestination> _onRemoteFailure(Failure failure) async {
    if (failure is UnauthorizedFailure) {
      await local.clearSession();
      return const GoToSignUp();
    }
    return _fromLocalFlags();
  }

  Future<StartupDestination> _onRemoteSuccess(OnboardingStatus status) async {
    await local.syncFromOnboardingStatus(status);
    return _fromStatus(status);
  }

  Future<StartupDestination> _fromStatus(OnboardingStatus status) async {
    // After submit: waiting / rejected / active — home only once bank is saved.
    // Rejected docs are re-uploaded from Profile, not the onboarding flow.
    if (status.shouldShowHomeShell) {
      return _homeOrBank();
    }

    switch (status.status) {
      case OnboardingDriverStatus.approved:
      case OnboardingDriverStatus.pendingReview:
      case OnboardingDriverStatus.suspended:
      case OnboardingDriverStatus.rejected:
        return _homeOrBank();
      case OnboardingDriverStatus.pendingOnboarding:
      case OnboardingDriverStatus.unknown:
        break;
    }

    // Profile selfie is app-local; block later steps until it succeeds.
    if (!await local.isProfilePictureUploaded()) {
      return const GoToProfilePicture();
    }
    // Prefer server `addressCompleted` after sync; local flag is offline cache.
    if (!status.addressCompleted) {
      return const GoToAddressDetails();
    }

    final next = (status.nextStep ?? '').toUpperCase();

    if (next.contains('PROFILE') ||
        next.contains('PHOTO') ||
        next.contains('SELFIE')) {
      return const GoToProfilePicture();
    }
    if (next.contains('ADDRESS')) {
      return const GoToAddressDetails();
    }
    if (next.contains('VEHICLE')) {
      return const GoToVehicleDetails();
    }
    if (next.contains('LOCATION')) {
      return const GoToOperatingLocation();
    }
    if (next.contains('BANK') ||
        next.contains('PAYOUT') ||
        next.contains('PASSBOOK')) {
      return const GoToBankDetails();
    }
    if (next.contains('SUBMIT') || next.contains('CONSENT')) {
      return const GoToDocumentOnboarding(openConsent: true);
    }
    if (next.contains('UPLOAD') || next.contains('DOCUMENT')) {
      return _documentDestinationFromStatus(status) ??
          const GoToDocumentOnboarding();
    }

    if (status.vehicle == null) {
      return const GoToVehicleDetails();
    }
    if (status.location == null) {
      return const GoToOperatingLocation();
    }

    final docsDest = _documentDestinationFromStatus(status);
    if (docsDest != null) {
      return docsDest;
    }

    // Docs complete on server — finish payout bank before home (unless skipped).
    if (!await local.isBankDetailsSaved() &&
        !await local.isBankDetailsSkipped()) {
      return const GoToBankDetails();
    }

    return const GoToDocumentOnboarding(openConsent: true);
  }

  Future<StartupDestination> _fromLocalFlags() async {
    if (await local.isOnboardingCompleted()) {
      // No onboarding bearer here — completed means go home (not bank).
      return const GoToHome();
    }
    if (!await local.isProfilePictureUploaded()) {
      return const GoToProfilePicture();
    }
    if (!await local.isAddressSubmitted()) {
      return const GoToAddressDetails();
    }
    if (!await local.isVehicleDetailsSaved()) {
      return const GoToVehicleDetails();
    }
    if (!await local.isOperatingLocationSaved()) {
      return const GoToOperatingLocation();
    }

    for (final type in DocumentType.values) {
      if (!await local.isDocumentUploaded(type)) {
        return GoToDocumentOnboarding(initialType: type);
      }
    }

    // All document images present — open consent/submit, then bank.
    return const GoToDocumentOnboarding(openConsent: true);
  }

  /// After docs are submitted ([shouldShowHomeShell]), bank is still required
  /// while an onboarding bearer remains. Once that bearer is cleared
  /// (approval / active login), go straight home.
  Future<StartupDestination> _homeOrBank() async {
    final onboardingToken = await local.readOnBoardingToken();
    final stillOnboarding =
        onboardingToken != null && onboardingToken.isNotEmpty;
    if (!stillOnboarding) {
      return const GoToHome();
    }
    if (!await local.isBankDetailsSaved() &&
        !await local.isBankDetailsSkipped()) {
      return const GoToBankDetails();
    }
    return const GoToHome();
  }

  /// Resume incomplete onboarding at the first document still missing sides.
  /// Does not treat REJECTED as a reason to reopen the onboarding flow.
  GoToDocumentOnboarding? _documentDestinationFromStatus(
    OnboardingStatus status,
  ) {
    for (final type in DocumentType.values) {
      final items = status.documents
          .where((d) => d.uiDocumentType == type)
          .toList();
      final needsUpload = items.isEmpty ||
          items.any(
            (d) =>
                d.status == DocumentChecklistStatus.missing ||
                d.status == DocumentChecklistStatus.pendingUpload,
          );
      if (needsUpload) {
        return GoToDocumentOnboarding(initialType: type);
      }
    }
    return null;
  }
}
