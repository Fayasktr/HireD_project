import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/online_status/di/online_status_injector.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_picture_update_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/personal_info_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/residential_address_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/vehicle_profile_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/driver_online_status_chip.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_header_card.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_menu_section.dart';
import 'package:driver_app/shared/auth/domain/entities/authenticated_driver.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/features/privacy/presentation/pages/privacy_and_consent_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/about_hired_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/logout_confirmation_dialog.dart';
import 'package:driver_app/features/support/presentation/pages/help_and_support_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Driver Profile tab — brand header + account / support / logout menus.
class DriverProfileScreen extends ConsumerStatefulWidget {
  const DriverProfileScreen({
    super.key,
    this.onlineStatusController,
  });

  /// Optional inject for tests; otherwise created via [OnlineStatusInjector].
  final OnlineStatusController? onlineStatusController;

  @override
  ConsumerState<DriverProfileScreen> createState() =>
      _DriverProfileScreenState();
}

class _DriverProfileScreenState extends ConsumerState<DriverProfileScreen> {
  late final OnlineStatusController _onlineStatus;
  late final bool _ownsOnlineStatus;
  late final ProfilePictureUpdateController _photoController;
  String? _operatingRegionTrailing;
  DriverType? _driverType;
  int _regionLoadSerial = 0;
  int _driverTypeLoadSerial = 0;

  @override
  void initState() {
    super.initState();
    final injected = widget.onlineStatusController;
    _ownsOnlineStatus = injected == null;
    _onlineStatus = injected ?? OnlineStatusInjector.controller();
    _photoController = ProfileInjector.createProfilePictureUpdateController();
    _onlineStatus.load();
    _loadOperatingRegionTrailing();
    _loadDriverType();
  }

  @override
  void dispose() {
    _photoController.dispose();
    if (_ownsOnlineStatus) {
      _onlineStatus.dispose();
    }
    super.dispose();
  }

  Future<void> _refreshProfile() async {
    if (!mounted) return;
    context.read<AuthUserBloc>().add(const AuthUserRefreshRequested());
    await _onlineStatus.load();
    await Future.wait<void>([
      _loadOperatingRegionTrailing(),
      _loadDriverType(),
    ]);
    ref.invalidate(onboardingStatusProvider);
  }

  Future<void> _editProfilePhoto() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final result = await _photoController.pickAndUpload(source);
    if (!mounted) return;

    if (result.isSuccess) {
      final driver = context.read<AuthUserBloc>().state.driverOrNull;
      if (driver != null && result.url != null) {
        context.read<AuthUserBloc>().add(
              AuthUserDriverUpdated(
                driver.copyWith(profileImageUrl: result.url),
              ),
            );
      } else {
        context.read<AuthUserBloc>().add(const AuthUserRefreshRequested());
      }
      AppSnackBar.success(context, ProfileStrings.profilePhotoUpdated);
      return;
    }

    if (result.failure != null) {
      AppSnackBar.error(
        context,
        result.failure!.message.isNotEmpty
            ? result.failure!.message
            : ProfileStrings.profilePhotoUpdateFailed,
      );
    }
  }

  Future<void> _loadOperatingRegionTrailing() async {
    final serial = ++_regionLoadSerial;
    final result =
        await ProfileInjector.createGetDriverVehicleProfile()();
    if (!mounted || serial != _regionLoadSerial) return;

    result.fold(
      (_) {
        setState(() => _operatingRegionTrailing = null);
      },
      (profile) {
        final zone = profile.location.zone?.trim();
        setState(() {
          _operatingRegionTrailing =
              (zone == null || zone.isEmpty) ? null : zone;
        });
      },
    );
  }

  Future<void> _loadDriverType() async {
    final serial = ++_driverTypeLoadSerial;
    final result = await ProfileInjector.createGetDriverPersonalInfo()();
    if (!mounted || serial != _driverTypeLoadSerial) return;

    result.fold(
      (_) {
        setState(() => _driverType = null);
      },
      (info) {
        setState(() => _driverType = info.driverType);
      },
    );
  }

  bool _canEditProfileDetails(AuthenticatedDriver? driver) {
    if (driver == null) return true;
    return driver.isActive || driver.isPendingOnboarding;
  }

  Future<void> _openVehicleProfile() async {
    final driver = context.read<AuthUserBloc>().state.driverOrNull;
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => VehicleProfileScreen(
          controller: ProfileInjector.createVehicleProfileController(
            canEdit: _canEditProfileDetails(driver),
          ),
        ),
      ),
    );
    if (!mounted) return;
    await _loadOperatingRegionTrailing();
  }

  Future<void> _openPersonalInfo({String? profileImageUrl}) async {
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => PersonalInfoScreen(
          controller: ProfileInjector.createPersonalInfoController(),
          profileImageUrl: profileImageUrl,
        ),
      ),
    );
    if (!mounted) return;
    await _loadDriverType();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          buildWhen: (previous, next) =>
              previous.driverOrNull?.status != next.driverOrNull?.status ||
              previous.driverOrNull?.fullName != next.driverOrNull?.fullName ||
              previous.driverOrNull?.profileImageUrl !=
                  next.driverOrNull?.profileImageUrl ||
              previous.displayName != next.displayName ||
              previous.displayId != next.displayId,
          builder: (context, state) {
            final driver = state.driverOrNull;
            final asyncOnboarding = ref.watch(onboardingStatusProvider);
            final onboardingData = asyncOnboarding.asData?.value;

            final accountStatus = driver != null
                ? DriverAccountStatus.fromApi(driver.status)
                : (onboardingData != null
                    ? _mapOnboardingStatus(onboardingData.status)
                    : DriverAccountStatus.unknown);

            final displayName = driver?.fullName ??
                (onboardingData != null && onboardingData.displayName != 'Driver'
                    ? onboardingData.displayName
                    : state.displayName);

            final displayId = driver?.displayId ??
                (onboardingData != null && onboardingData.driverId.isNotEmpty
                    ? onboardingData.driverId
                    : state.displayId);

            // Onboarding /status requires an onboarding JWT. Active drivers use
            // access-token document APIs only — never poll onboarding status.
            final documentsTrailing = driver != null && driver.isActive
                ? null
                : _documentsTrailing(ref);

            return RefreshIndicator(
              color: AppColors.primary,
              backgroundColor: AppColors.surfaceCard,
              onRefresh: _refreshProfile,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(
                  AppDimensions.screenPaddingH,
                  AppDimensions.space24,
                  AppDimensions.screenPaddingH,
                  AppDimensions.screenPaddingBottom,
                ),
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          ProfileStrings.brandTitle,
                          style: AppTextStyles.titleLarge(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      ListenableBuilder(
                        listenable: _onlineStatus,
                        builder: (context, _) => DriverOnlineStatusChip(
                          isOnline: _onlineStatus.isOnline,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppDimensions.space16),
                  ListenableBuilder(
                    listenable: _photoController,
                    builder: (context, _) => ProfileHeaderCard(
                      driverName: displayName,
                      driverId: displayId,
                      accountStatus: accountStatus,
                      driverType: _driverType,
                      profileImageUrl: driver?.profileImageUrl,
                      isUploadingPhoto: _photoController.isBusy,
                      onEditPhoto: driver != null ? _editProfilePhoto : null,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space20),
                  ProfileMenuSection(
                  title: ProfileStrings.accountSection,
                  items: [
                    ProfileMenuItem(
                      icon: Icons.person_outline_rounded,
                      label: ProfileStrings.personalInformation,
                      onTap: () => _openPersonalInfo(
                        profileImageUrl: driver?.profileImageUrl,
                      ),
                    ),
                    ProfileMenuItem(
                      icon: Icons.home_outlined,
                      label: ProfileStrings.residentialAddress,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => ResidentialAddressScreen(
                              controller: ProfileInjector
                                  .createAddressDetailsController(
                                canEdit: _canEditProfileDetails(driver),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.description_outlined,
                      label: ProfileStrings.documents,
                      trailing: documentsTrailing,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => DriverDocumentsScreen(
                              controller: ProfileInjector
                                  .createProfileDocumentsController(),
                            ),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.directions_car_outlined,
                      label: ProfileStrings.vehicleDetailsAndLocation,
                      trailing: _operatingRegionTrailing ??
                          ProfileStrings.operatingRegionUnset,
                      onTap: _openVehicleProfile,
                    ),
                    ProfileMenuItem(
                      icon: Icons.account_balance_outlined,
                      label: ProfileStrings.bankDetails,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => BankDetailsScreen(
                              controller: ProfileInjector
                                  .createBankDetailsController(),
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space20),
                ProfileMenuSection(
                  title: ProfileStrings.supportSection,
                  items: [
                    ProfileMenuItem(
                      icon: Icons.headset_mic_outlined,
                      label: ProfileStrings.helpSupport,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => const HelpAndSupportScreen(),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.verified_user_outlined,
                      label: ProfileStrings.privacyConsent,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => const PrivacyAndConsentScreen(),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.info_outline_rounded,
                      label: ProfileStrings.aboutHired,
                      trailing: ProfileStrings.aboutVersion,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => const AboutHireDScreen(),
                          ),
                        );
                      },
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space20),
                  ProfileMenuSection(
                    items: [
                      ProfileMenuItem(
                        icon: Icons.logout_rounded,
                        label: ProfileStrings.logOut,
                        destructive: true,
                        onTap: () => _logOut(context, ref),
                      ),
                    ],
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  String? _documentsTrailing(WidgetRef ref) {
    final asyncStatus = ref.watch(onboardingStatusProvider);
    return asyncStatus.whenOrNull(
      data: (status) {
        final docs = status.documents;
        if (docs.isEmpty) return null;
        final uploaded = docs
            .where((d) => d.status != DocumentChecklistStatus.missing)
            .length;
        return ProfileStrings.documentsUploadedTrailing(uploaded, docs.length);
      },
    );
  }

  static DriverAccountStatus _mapOnboardingStatus(
      OnboardingDriverStatus status) {
    switch (status) {
      case OnboardingDriverStatus.pendingOnboarding:
        return DriverAccountStatus.pendingOnboarding;
      case OnboardingDriverStatus.pendingReview:
        return DriverAccountStatus.pendingReview;
      case OnboardingDriverStatus.approved:
        return DriverAccountStatus.active;
      case OnboardingDriverStatus.suspended:
        return DriverAccountStatus.suspended;
      case OnboardingDriverStatus.rejected:
      case OnboardingDriverStatus.unknown:
        return DriverAccountStatus.unknown;
    }
  }

  Future<void> _logOut(BuildContext context, WidgetRef ref) async {
    final confirmed = await showLogoutConfirmationDialog(context);
    if (!confirmed || !context.mounted) return;

    final outcome = await AuthInjector.createLogoutDriverUseCase()();
    if (!context.mounted) return;

    await outcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (_) async {
        context.read<AuthUserBloc>().add(const AuthUserCleared());
        ref.invalidate(onboardingStatusProvider);
        if (!context.mounted) return;
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute<void>(
            builder: (_) => const SignInScreen(),
          ),
          (_) => false,
        );
      },
    );
  }
}
