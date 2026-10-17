import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/profile/di/profile_injector.dart';
import 'package:driver_app/features/profile/presentation/pages/personal_info_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/profile_documents_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/vehicle_profile_screen.dart';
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
class DriverProfileScreen extends ConsumerWidget {
  const DriverProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          builder: (context, state) {
            final isActive = state.isActiveDriver;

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
                        HomeStrings.profileTitle,
                        style: AppTextStyles.titleLarge(
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: isActive
                            ? AppColors.successLight
                            : AppColors.warningLight,
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusMd),
                        border: Border.all(
                          color: isActive
                              ? AppColors.successBorder
                              : AppColors.warningBorder,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.space8,
                          vertical: AppDimensions.space4,
                        ),
                        child: Text(
                          isActive
                              ? HomeStrings.activeBadge
                              : HomeStrings.pendingBadge,
                          style: AppTextStyles.caption(
                            color: isActive
                                ? AppColors.successText
                                : AppColors.warningText,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space16),
                _ProfileHeaderCard(
                  driverName: state.displayName,
                  driverId: state.displayId,
                ),
                const SizedBox(height: AppDimensions.space20),
                ProfileMenuSection(
                  title: HomeStrings.accountSection,
                  items: [
                    ProfileMenuItem(
                      icon: Icons.person_outline_rounded,
                      label: HomeStrings.personalInfo,
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => PersonalInfoScreen(
                              controller: ProfileInjector
                                  .createPersonalInfoController(),
                            ),
                          ),
                        );
                      },
                    ),
                    ProfileMenuItem(
                      icon: Icons.description_outlined,
                      label: HomeStrings.documents,
                      trailing: isActive ? null : HomeStrings.pendingBadge,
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
                      label: HomeStrings.vehicleDetails,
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
                  ],
                ),
                const SizedBox(height: AppDimensions.space20),
                ProfileMenuSection(
                  title: HomeStrings.supportSection,
                  items: [
                    ProfileMenuItem(
                      icon: Icons.help_outline_rounded,
                      label: HomeStrings.helpSupport,
                      onTap: () =>
                          AppSnackBar.info(context, HomeStrings.comingSoon),
                    ),
                    ProfileMenuItem(
                      icon: Icons.privacy_tip_outlined,
                      label: HomeStrings.privacyConsent,
                      onTap: () =>
                          AppSnackBar.info(context, HomeStrings.comingSoon),
                    ),
                    ProfileMenuItem(
                      icon: Icons.info_outline_rounded,
                      label: HomeStrings.aboutHired,
                      trailing: 'v1.0.0',
                      onTap: () =>
                          AppSnackBar.info(context, HomeStrings.comingSoon),
                    ),
                  ],
                ),
                const SizedBox(height: AppDimensions.space20),
                ProfileMenuSection(
                  items: [
                    ProfileMenuItem(
                      icon: Icons.logout_rounded,
                      label: HomeStrings.logOut,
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

class _ProfileHeaderCard extends StatelessWidget {
  const _ProfileHeaderCard({
    required this.driverName,
    required this.driverId,
  });

  final String driverName;
  final String driverId;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space20),
        child: Row(
          children: [
            DecoratedBox(
              decoration: const BoxDecoration(
                color: AppColors.brandLight,
                shape: BoxShape.circle,
              ),
              child: SizedBox.square(
                dimension: AppDimensions.iconBadgeSize,
                child: Center(
                  child: Text(
                    _initials(driverName),
                    style: AppTextStyles.titleMedium(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    driverName,
                    style: AppTextStyles.titleMedium(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Text(
                    '${HomeStrings.driverIdLabel}: $driverId',
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textMuted,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'DR';
    if (parts.length == 1) {
      return parts.first.substring(0, 1).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
}
