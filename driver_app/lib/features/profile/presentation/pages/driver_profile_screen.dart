import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/image_source_sheet.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_picture_update_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/personal_info_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/profile_documents_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/vehicle_profile_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_header_card.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_menu_section.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Driver Profile tab — header card + account / support / logout menus.
class DriverProfileScreen extends ConsumerStatefulWidget {
  const DriverProfileScreen({
    super.key,
    this._profilePictureController,
  });

  final ProfilePictureUpdateController? _profilePictureController;

  @override
  ConsumerState<DriverProfileScreen> createState() =>
      _DriverProfileScreenState();
}

class _DriverProfileScreenState extends ConsumerState<DriverProfileScreen> {
  late final ProfilePictureUpdateController _photoController;
  late final bool _ownsPhotoController;

  @override
  void initState() {
    super.initState();
    final injected = widget._profilePictureController;
    _ownsPhotoController = injected == null;
    _photoController =
        injected ?? ProfileInjector.createProfilePictureUpdateController();
    _photoController.addListener(_onPhotoControllerChanged);
  }

  @override
  void dispose() {
    _photoController.removeListener(_onPhotoControllerChanged);
    if (_ownsPhotoController) {
      _photoController.dispose();
    }
    super.dispose();
  }

  void _onPhotoControllerChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _onEditPhoto() async {
    final source = await ImageSourceSheet.show(context);
    if (source == null || !mounted) return;

    final result = await _photoController.pickAndUpload(source);
    if (!mounted) return;

    if (result.cancelled) return;

    if (result.failure != null) {
      AppSnackBar.error(
        context,
        result.failure!.message.isNotEmpty
            ? result.failure!.message
            : ProfileStrings.profilePhotoUpdateFailed,
      );
      return;
    }

    if (!result.isSuccess) {
      AppSnackBar.error(context, ProfileStrings.profilePhotoUpdateFailed);
      return;
    }

    final driver = context.read<AuthUserBloc>().state.driverOrNull;
    if (driver != null) {
      context.read<AuthUserBloc>().add(
            AuthUserDriverUpdated(
              driver.copyWith(profileImageUrl: result.url),
            ),
          );
    } else {
      context.read<AuthUserBloc>().add(const AuthUserRefreshRequested());
    }

    AppSnackBar.success(context, ProfileStrings.profilePhotoUpdated);
  }

  @override
  Widget build(BuildContext context) {
    final documentsTrailing = _documentsTrailing(ref);

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          builder: (context, state) {
            final driver = state.driverOrNull;

            return ListView(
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
                        ProfileStrings.screenTitle,
                        style: AppTextStyles.titleLarge(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const _OnlinePill(),
                  ],
                ),
                const SizedBox(height: AppDimensions.space16),
                ProfileHeaderCard(
                  driverName: state.displayName,
                  driverId: state.displayId,
                  isActive: state.isActiveDriver,
                  phone: driver?.phone,
                  email: driver?.email,
                  profileImageUrl: driver?.profileImageUrl,
                  isUploadingPhoto: _photoController.isBusy,
                  onEditPhoto: _onEditPhoto,
                ),
                const SizedBox(height: AppDimensions.space20),
                ProfileMenuSection(
                  title: ProfileStrings.accountSection,
                  items: [
                    ProfileMenuItem(
                      icon: Icons.person_outline_rounded,
                      label: ProfileStrings.personalInformation,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => PersonalInfoScreen(
                              controller: ProfileInjector
                                  .createPersonalInfoController(),
                              profileImageUrl: driver?.profileImageUrl,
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
                            builder: (_) => ProfileDocumentsScreen(
                              controller: ProfileInjector
                                  .createProfileDocumentsController(),
                            ),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.directions_car_outlined,
                      label: ProfileStrings.vehicleDetails,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => VehicleProfileScreen(
                              controller: ProfileInjector
                                  .createVehicleProfileController(),
                            ),
                          ),
                        );
                      },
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
                      onTap: () =>
                          AppSnackBar.info(context, ProfileStrings.comingSoon),
                    ),
                    ProfileMenuItem(
                      icon: Icons.verified_user_outlined,
                      label: ProfileStrings.privacyConsent,
                      onTap: () =>
                          AppSnackBar.info(context, ProfileStrings.comingSoon),
                    ),
                    ProfileMenuItem(
                      icon: Icons.info_outline_rounded,
                      label: ProfileStrings.aboutHired,
                      trailing: ProfileStrings.aboutVersion,
                      onTap: () =>
                          AppSnackBar.info(context, ProfileStrings.comingSoon),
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

  Future<void> _logOut(BuildContext context, WidgetRef ref) async {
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

class _OnlinePill extends StatelessWidget {
  const _OnlinePill();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space4,
        ),
        child: Text(
          ProfileStrings.onlineBadge,
          style: AppTextStyles.caption(
            color: AppColors.textSecondary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}
