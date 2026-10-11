import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/widgets/verification_timeline_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Verification status content shown on Home instead of trip cards.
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
    final rejected = status.rejectedDocuments;
    final documentsCta = status.isRejected
        ? HomeStrings.updateDocumentsCta
        : HomeStrings.viewDocuments;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space8,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        const SizedBox(height: AppDimensions.space16),
        Center(child: _StatusHero(status: status)),
        const SizedBox(height: AppDimensions.space24),
        Text(
          status.displayTitle,
          textAlign: TextAlign.center,
          style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
        ),
        const SizedBox(height: AppDimensions.space8),
        Text(
          status.displaySubtitle,
          textAlign: TextAlign.center,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space24),
        VerificationTimelineCard(status: status),
        if (rejected.isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space16),
          _RejectedDocumentsCard(items: rejected),
        ],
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
          child: Text(documentsCta),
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

class _StatusHero extends StatelessWidget {
  const _StatusHero({required this.status});

  final OnboardingStatus status;

  @override
  Widget build(BuildContext context) {
    final Color ring;
    final Color fill;
    final IconData? fallbackIcon;

    if (status.isRejected) {
      ring = AppColors.error.withValues(alpha: 0.12);
      fill = AppColors.errorLight;
      fallbackIcon = Icons.error_outline_rounded;
    } else if (status.isApproved) {
      ring = AppColors.success.withValues(alpha: 0.12);
      fill = AppColors.successLight;
      fallbackIcon = Icons.verified_rounded;
    } else if (status.isSuspended) {
      ring = AppColors.warning.withValues(alpha: 0.12);
      fill = AppColors.warningLight;
      fallbackIcon = Icons.pause_circle_outline_rounded;
    } else {
      ring = AppColors.primary.withValues(alpha: 0.10);
      fill = AppColors.brandLight;
      fallbackIcon = null;
    }

    return SizedBox.square(
      dimension: 160,
      child: Stack(
        alignment: Alignment.center,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: ring.withValues(alpha: 0.45),
            ),
            child: const SizedBox.square(dimension: 208),
          ),
          DecoratedBox(
            decoration: BoxDecoration(shape: BoxShape.circle, color: ring),
            child: const SizedBox.square(dimension: 184),
          ),
          DecoratedBox(
            decoration: BoxDecoration(shape: BoxShape.circle, color: fill),
            child: SizedBox.square(
              dimension: 160,
              child: Center(
                child: fallbackIcon == null
                    ? SizedBox.square(
                        dimension: 56,
                        child: SvgPicture.asset(
                          AppAssets.shieldCheck,
                          fit: BoxFit.contain,
                        ),
                      )
                    : Icon(
                        fallbackIcon,
                        size: 56,
                        color: status.isRejected
                            ? AppColors.error
                            : status.isApproved
                                ? AppColors.success
                                : AppColors.warningText,
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RejectedDocumentsCard extends StatelessWidget {
  const _RejectedDocumentsCard({required this.items});

  final List<DocumentChecklistItem> items;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.errorLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.errorBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              HomeStrings.rejectedDocsHeading,
              style: AppTextStyles.bodyLarge(
                color: AppColors.errorText,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            for (var i = 0; i < items.length; i++) ...[
              if (i > 0) const SizedBox(height: AppDimensions.space12),
              _RejectedDocRow(item: items[i]),
            ],
          ],
        ),
      ),
    );
  }
}

class _RejectedDocRow extends StatelessWidget {
  const _RejectedDocRow({required this.item});

  final DocumentChecklistItem item;

  @override
  Widget build(BuildContext context) {
    final reason = item.rejectionReason?.trim();

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.only(top: 2),
          child: Icon(
            Icons.cancel_outlined,
            size: AppDimensions.iconSm,
            color: AppColors.error,
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.displayName,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              if (reason != null && reason.isNotEmpty) ...[
                const SizedBox(height: AppDimensions.space4),
                Text(
                  reason,
                  style: AppTextStyles.bodySmall(color: AppColors.errorText),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
