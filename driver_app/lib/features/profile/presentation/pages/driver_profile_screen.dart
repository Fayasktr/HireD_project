import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_up_screen.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_menu_section.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Driver Profile tab — header card + account / support / logout menus.
class DriverProfileScreen extends ConsumerWidget {
  const DriverProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncStatus = ref.watch(onboardingStatusProvider);
    final status = asyncStatus.asData?.value;
    final isApproved =
        status?.status == OnboardingDriverStatus.approved;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: ListView(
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
                    color: isApproved
                        ? AppColors.successLight
                        : AppColors.warningLight,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                    border: Border.all(
                      color: isApproved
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
                      isApproved
                          ? HomeStrings.activeBadge
                          : HomeStrings.pendingBadge,
                      style: AppTextStyles.caption(
                        color: isApproved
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
              driverId: status?.driverId ?? '—',
              isActive: isApproved,
            ),
            const SizedBox(height: AppDimensions.space20),
            ProfileMenuSection(
              title: HomeStrings.accountSection,
              items: [
                ProfileMenuItem(
                  icon: Icons.person_outline_rounded,
                  label: HomeStrings.personalInfo,
                  onTap: () =>
                      AppSnackBar.info(context, HomeStrings.comingSoon),
                ),
                ProfileMenuItem(
                  icon: Icons.description_outlined,
                  label: HomeStrings.documents,
                  trailing: isApproved ? null : HomeStrings.pendingBadge,
                  onTap: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute<void>(
                        builder: (_) => const DriverDocumentsScreen(),
                      ),
                    );
                  },
                ),
                ProfileMenuItem(
                  icon: Icons.directions_car_outlined,
                  label: HomeStrings.vehicleDetails,
                  onTap: () =>
                      AppSnackBar.info(context, HomeStrings.comingSoon),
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
                  onTap: () {
                    Navigator.pushAndRemoveUntil(
                      context,
                      MaterialPageRoute<void>(
                        builder: (_) => const SignUpScreen(),
                      ),
                      (_) => false,
                    );
                  },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileHeaderCard extends StatelessWidget {
  const _ProfileHeaderCard({
    required this.driverId,
    required this.isActive,
  });

  final String driverId;
  final bool isActive;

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
        child: Column(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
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
                        'DR',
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
                        'Driver',
                        style: AppTextStyles.titleMedium(
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: AppDimensions.space4),
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              driverId,
                              style: AppTextStyles.bodySmall(
                                color: AppColors.textMuted,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: AppDimensions.space8),
                          DecoratedBox(
                            decoration: BoxDecoration(
                              color: isActive
                                  ? AppColors.successLight
                                  : AppColors.warningLight,
                              borderRadius: BorderRadius.circular(
                                AppDimensions.radiusSm + 2,
                              ),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: AppDimensions.space8,
                                vertical: AppDimensions.space2,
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
                                ).copyWith(fontSize: 11),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                TextButton(
                  onPressed: () =>
                      AppSnackBar.info(context, HomeStrings.comingSoon),
                  child: Text(HomeStrings.edit),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
