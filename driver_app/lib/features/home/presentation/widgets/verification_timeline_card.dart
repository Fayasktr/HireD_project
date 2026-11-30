import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Three-step verification timeline used on the pending home screen.
class VerificationTimelineCard extends StatelessWidget {
  const VerificationTimelineCard({super.key, required this.status});

  final OnboardingStatus status;

  @override
  Widget build(BuildContext context) {
    final submitted = status.documentsSubmitted ||
        status.isApproved ||
        status.isRejected ||
        status.status == OnboardingDriverStatus.pendingReview;
    final rejected = status.isRejected;
    final activated = status.isApproved;
    final reviewing = !rejected &&
        !activated &&
        (status.status == OnboardingDriverStatus.pendingReview || submitted);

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
              subtitle: rejected
                  ? HomeStrings.timelineRejectedHint
                  : HomeStrings.timelineReviewHint,
              isDone: activated,
              isCurrent: reviewing || rejected,
              isFailed: rejected,
              showChip: reviewing || rejected,
              chipLabel: rejected
                  ? HomeStrings.rejectedChip
                  : HomeStrings.inProgressChip,
              showConnector: true,
            ),
            _TimelineStep(
              title: HomeStrings.timelineActivated,
              subtitle: HomeStrings.timelineActivatedHint,
              isDone: activated,
              isCurrent: false,
              showChip: activated,
              chipLabel: activated ? HomeStrings.doneChip : null,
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
    this.chipLabel,
    this.isFailed = false,
  });

  final String title;
  final String? subtitle;
  final bool isDone;
  final bool isCurrent;
  final bool showConnector;
  final bool showChip;
  final String? chipLabel;
  final bool isFailed;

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
                _Dot(
                  isDone: isDone,
                  isCurrent: isCurrent,
                  isFailed: isFailed,
                ),
                if (showConnector)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(
                        vertical: AppDimensions.space4,
                      ),
                      color: isDone
                          ? AppColors.primary
                          : isFailed
                              ? AppColors.errorBorder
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
                              color: isFailed
                                  ? AppColors.errorText
                                  : AppColors.textMuted,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (showChip && chipLabel != null)
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: isFailed
                            ? AppColors.errorLight
                            : isDone
                                ? AppColors.successLight
                                : AppColors.warningLight,
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusMd),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.space8,
                          vertical: AppDimensions.space4,
                        ),
                        child: Text(
                          chipLabel!,
                          style: AppTextStyles.caption(
                            color: isFailed
                                ? AppColors.errorText
                                : isDone
                                    ? AppColors.successText
                                    : AppColors.warningText,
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
  const _Dot({
    required this.isDone,
    required this.isCurrent,
    this.isFailed = false,
  });

  final bool isDone;
  final bool isCurrent;
  final bool isFailed;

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

    if (isFailed) {
      return const DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.error,
          shape: BoxShape.circle,
        ),
        child: SizedBox.square(
          dimension: AppDimensions.checkboxSize,
          child: Icon(
            Icons.close_rounded,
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
