import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/features/profile/presentation/pages/update_document_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Lists each onboarding document side and its verification status.
class DriverDocumentsScreen extends ConsumerWidget {
  const DriverDocumentsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncStatus = ref.watch(onboardingStatusProvider);

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          HomeStrings.documentsTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: asyncStatus.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Text(error.toString().replaceFirst('Exception: ', '')),
        ),
        data: (status) => RefreshIndicator(
          onRefresh: () =>
              ref.read(onboardingStatusProvider.notifier).refresh(),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            children: [
              Text(
                HomeStrings.documentsSubtitle,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.surfaceCard,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
                  border: Border.all(color: AppColors.borderDefault),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < status.documents.length; i++) ...[
                      if (i > 0)
                        const Divider(
                          height: 1,
                          color: AppColors.borderDefault,
                        ),
                      _DocumentRow(
                        item: status.documents[i],
                        onTap: status.documents[i].canUpdate
                            ? () {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute<void>(
                                    builder: (_) => UpdateDocumentScreen(
                                      item: status.documents[i],
                                    ),
                                  ),
                                );
                              }
                            : null,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.item, this.onTap});

  final DocumentChecklistItem item;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.displayName,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (item.rejectionReason != null &&
                      item.rejectionReason!.isNotEmpty) ...[
                    const SizedBox(height: AppDimensions.space4),
                    Text(
                      '${HomeStrings.rejectionPrefix}${item.rejectionReason}',
                      style: AppTextStyles.bodySmall(
                        color: AppColors.errorText,
                      ),
                    ),
                  ] else if (item.originalFileName != null) ...[
                    const SizedBox(height: AppDimensions.space4),
                    Text(
                      item.originalFileName!,
                      style: AppTextStyles.bodySmall(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            _StatusChip(status: item.status),
            if (onTap != null) ...[
              const SizedBox(width: AppDimensions.space8),
              const Icon(
                Icons.chevron_right_rounded,
                size: AppDimensions.iconSm,
                color: AppColors.textMuted,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status});

  final DocumentChecklistStatus status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, border) = switch (status) {
      DocumentChecklistStatus.approved => (
          AppColors.successLight,
          AppColors.successText,
          AppColors.successBorder,
        ),
      DocumentChecklistStatus.rejected => (
          AppColors.errorLight,
          AppColors.errorText,
          AppColors.errorBorder,
        ),
      DocumentChecklistStatus.pendingReview ||
      DocumentChecklistStatus.uploaded ||
      DocumentChecklistStatus.pendingUpload => (
          AppColors.warningLight,
          AppColors.warningText,
          AppColors.warningBorder,
        ),
      DocumentChecklistStatus.missing => (
          AppColors.surfaceContainerLow,
          AppColors.textSecondary,
          AppColors.borderDefault,
        ),
    };

    return DecoratedBox(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: border),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space4,
        ),
        child: Text(
          status.label,
          style: AppTextStyles.caption(
            color: fg,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}
