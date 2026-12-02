import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_circle_button.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// About HireD — one job: explain who HireD is for drivers.
class AboutHireDScreen extends StatelessWidget {
  const AboutHireDScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leadingWidth: 64,
        leading: Center(
          child: AppCircleButton(
            icon: Icons.chevron_left_rounded,
            tooltip: ProfileStrings.backTooltip,
            onPressed: () => Navigator.of(context).pop(),
          ),
        ),
        title: Text(
          ProfileStrings.aboutHired,
          style: AppTextStyles.titleSmall(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space16,
          AppDimensions.screenPaddingH,
          AppDimensions.space40,
        ),
        children: [
          const _BrandHeader(),
          const SizedBox(height: AppDimensions.space32),
          Text(
            ProfileStrings.aboutMissionOverline,
            style: AppTextStyles.overline(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          AppSurfaceCard(
            child: Text(
              ProfileStrings.aboutMissionBody,
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
            ),
          ),
          const SizedBox(height: AppDimensions.space24),
          Text(
            ProfileStrings.aboutPillarsOverline,
            style: AppTextStyles.overline(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppDimensions.space8),
          AppSurfaceCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _PillarRow(
                  icon: Icons.verified_outlined,
                  title: ProfileStrings.aboutPillarVerifiedTitle,
                  body: ProfileStrings.aboutPillarVerifiedBody,
                ),
                const Divider(
                  height: 1,
                  color: AppColors.divider,
                  indent: 68,
                  endIndent: 16,
                ),
                _PillarRow(
                  icon: Icons.account_balance_wallet_outlined,
                  title: ProfileStrings.aboutPillarPayoutsTitle,
                  body: ProfileStrings.aboutPillarPayoutsBody,
                ),
                const Divider(
                  height: 1,
                  color: AppColors.divider,
                  indent: 68,
                  endIndent: 16,
                ),
                _PillarRow(
                  icon: Icons.headset_mic_outlined,
                  title: ProfileStrings.aboutPillarSupportTitle,
                  body: ProfileStrings.aboutPillarSupportBody,
                ),
              ],
            ),
          ),
          const SizedBox(height: AppDimensions.space32),
          Text(
            ProfileStrings.aboutCopyright,
            style: AppTextStyles.caption(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            ProfileStrings.aboutRights,
            style: AppTextStyles.caption(color: AppColors.textMuted),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _BrandHeader extends StatelessWidget {
  const _BrandHeader();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: AppDimensions.iconBadgeSize,
          height: AppDimensions.iconBadgeSize,
          decoration: BoxDecoration(
            color: AppColors.primary,
            borderRadius: BorderRadius.circular(AppDimensions.iconBadgeRadius),
          ),
          child: const Icon(
            Icons.directions_car_outlined,
            color: AppColors.onPrimary,
            size: AppDimensions.iconLg,
          ),
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          ProfileStrings.brandTitle,
          style: AppTextStyles.titleLarge(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space4),
        Text(
          ProfileStrings.aboutTagline,
          style: AppTextStyles.bodyLarge(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space8),
        Text(
          ProfileStrings.aboutVersion,
          style: AppTextStyles.dataMono(
            color: AppColors.textMuted,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}

class _PillarRow extends StatelessWidget {
  const _PillarRow({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(AppDimensions.cardPadding),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: AppColors.surfaceAlt,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(
              icon,
              color: AppColors.textSecondary,
              size: AppDimensions.iconSm,
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  body,
                  style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
