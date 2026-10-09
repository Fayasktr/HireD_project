import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/widgets/verification_timeline_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Pending-verification content shown on Home instead of trip cards.
class PendingVerificationBody extends StatelessWidget {
  const PendingVerificationBody({
    super.key,
    required this.status,
    required this.isRefreshing,
    required this.onCheckStatus,
    required this.onViewDocuments,
  });

  final OnboardingStatus status;
  final bool isRefreshing;
  final VoidCallback onCheckStatus;
  final VoidCallback onViewDocuments;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        const SizedBox(height: AppDimensions.space16),
        Center(child: _ShieldHero()),
        const SizedBox(height: AppDimensions.space24),
        Text(
          status.status.title,
          textAlign: TextAlign.center,
          style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
        ),
        const SizedBox(height: AppDimensions.space8),
        Text(
          status.status.subtitle,
          textAlign: TextAlign.center,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space24),
        VerificationTimelineCard(status: status),
        const SizedBox(height: AppDimensions.space24),
        SizedBox(
          height: AppDimensions.inputHeight,
          width: double.infinity,
          child: FilledButton.icon(
            onPressed: isRefreshing ? null : onCheckStatus,
            icon: isRefreshing
                ? const SizedBox(
                    width: AppDimensions.iconSm,
                    height: AppDimensions.iconSm,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.onPrimary,
                    ),
                  )
                : const Icon(Icons.refresh_rounded, size: AppDimensions.iconSm),
            label: Text(HomeStrings.checkStatus),
          ),
        ),
        const SizedBox(height: AppDimensions.space8),
        TextButton(
          onPressed: onViewDocuments,
          child: Text(HomeStrings.viewDocuments),
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          HomeStrings.pullToRefresh,
          textAlign: TextAlign.center,
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
      ],
    );
  }
}

class _ShieldHero extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: 160,
      child: Stack(
        alignment: Alignment.center,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.primary.withValues(alpha: 0.05),
            ),
            child: const SizedBox.square(dimension: 208),
          ),
          DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.primary.withValues(alpha: 0.10),
            ),
            child: const SizedBox.square(dimension: 184),
          ),
          DecoratedBox(
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.brandLight,
            ),
            child: SizedBox.square(
              dimension: 160,
              child: Center(
                child: SizedBox.square(
                  dimension: 56,
                  child: SvgPicture.asset(
                    AppAssets.shieldCheck,
                    fit: BoxFit.contain,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
