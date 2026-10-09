import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:flutter/material.dart';

/// Three-step verification timeline used on the pending home screen.
class VerificationTimelineCard extends StatelessWidget {
  const VerificationTimelineCard({super.key, required this.status});

  final OnboardingStatus status;

  @override
  Widget build(BuildContext context) {
    final submitted = status.documentsSubmitted;
    final reviewing = status.status == OnboardingDriverStatus.pendingReview ||
        status.status == OnboardingDriverStatus.approved;
    final activated = status.status == OnboardingDriverStatus.approved;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          children: [
            _TimelineStep(
              title: HomeStrings.timelineSubmitted,
              subtitle: submitted ? null : 'Waiting for uploads',
              isDone: submitted,
              isCurrent: !submitted,
              showConnector: true,
            ),
            _TimelineStep(
              title: HomeStrings.timelineReview,
              subtitle: HomeStrings.timelineReviewHint,
              isDone: activated,
              isCurrent: reviewing && !activated,
              showChip: reviewing && !activated,
              showConnector: true,
            ),
            _TimelineStep(
              title: HomeStrings.timelineActivated,
              subtitle: HomeStrings.timelineActivatedHint,
              isDone: activated,
              isCurrent: false,
              showConnector: false,
            ),
          ],
        ),
      ),
    );
  }
}

class _TimelineStep extends StatelessWidget {
  const _TimelineStep({
    required this.title,
    required this.isDone,
    required this.isCurrent,
    required this.showConnector,
    this.subtitle,
    this.showChip = false,
  });

  final String title;
  final String? subtitle;
  final bool isDone;
  final bool isCurrent;
  final bool showConnector;
  final bool showChip;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: AppDimensions.checkboxSize,
            child: Column(
              children: [
                _Dot(isDone: isDone, isCurrent: isCurrent),
                if (showConnector)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(
                        vertical: AppDimensions.space4,
                      ),
                      color: isDone
                          ? AppColors.primary
                          : AppColors.borderDefault,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(
                bottom: showConnector ? AppDimensions.space16 : 0,
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: AppTextStyles.bodyLarge(
                            color: AppColors.textPrimary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (subtitle != null) ...[
                          const SizedBox(height: AppDimensions.space4),
                          Text(
                            subtitle!,
                            style: AppTextStyles.bodySmall(
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (showChip)
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: AppColors.warningLight,
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusMd),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.space8,
                          vertical: AppDimensions.space4,
                        ),
                        child: Text(
                          HomeStrings.inProgressChip,
                          style: AppTextStyles.caption(
                            color: AppColors.warningText,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.isDone, required this.isCurrent});

  final bool isDone;
  final bool isCurrent;

  @override
  Widget build(BuildContext context) {
    if (isDone) {
      return const DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.primary,
          shape: BoxShape.circle,
        ),
        child: SizedBox.square(
          dimension: AppDimensions.checkboxSize,
          child: Icon(
            Icons.check_rounded,
            size: 14,
            color: AppColors.onPrimary,
          ),
        ),
      );
    }

    if (isCurrent) {
      return DecoratedBox(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.primary, width: 2),
        ),
        child: const SizedBox.square(
          dimension: AppDimensions.checkboxSize,
          child: Center(
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
              child: SizedBox.square(dimension: 10),
            ),
          ),
        ),
      );
    }

    return DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.borderStrong),
      ),
      child: const SizedBox.square(dimension: AppDimensions.checkboxSize),
    );
  }
}
