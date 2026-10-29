import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_group.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/pages/view_document_screen.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Profile → Documents list. Matches HireD documents checklist UI.
class DriverDocumentsScreen extends StatefulWidget {
  const DriverDocumentsScreen({
    super.key,
    required this.controller,
  });

  final ProfileDocumentsController controller;

  @override
  State<DriverDocumentsScreen> createState() => _DriverDocumentsScreenState();
}

class _DriverDocumentsScreenState extends State<DriverDocumentsScreen> {
  @override
  void initState() {
    super.initState();
    widget.controller.load().then((_) {
      if (mounted) widget.controller.ensureFreshList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.documentsTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: ListenableBuilder(
        listenable: widget.controller,
        builder: (context, _) {
          final controller = widget.controller;
          return switch (controller.phase) {
            ProfileLoadPhase.initial ||
            ProfileLoadPhase.loading =>
              const ProfileLoadingView(),
            ProfileLoadPhase.noInternet => ProfileErrorView(
                title: ProfileStrings.errorNoInternetTitle,
                body: ProfileStrings.errorNoInternetBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.error => ProfileErrorView(
                title: ProfileStrings.errorTitle,
                body: controller.errorMessage ?? ProfileStrings.errorBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.unauthorized => const ProfileErrorView(
                title: ProfileStrings.unauthorizedTitle,
                body: ProfileStrings.unauthorizedBody,
              ),
            ProfileLoadPhase.notFound => const ProfileErrorView(
                title: ProfileStrings.notFoundTitle,
                body: ProfileStrings.notFoundBody,
              ),
            ProfileLoadPhase.loaded => _LoadedDocuments(
                controller: controller,
              ),
          };
        },
      ),
    );
  }
}

class _LoadedDocuments extends StatelessWidget {
  const _LoadedDocuments({required this.controller});

  final ProfileDocumentsController controller;

  Future<void> _openGroup(
    BuildContext context,
    DriverDocumentGroup group, {
    required bool updateMode,
  }) async {
    if (!updateMode && !group.canView) return;
    if (updateMode && !group.canUpdate) return;

    final documentsController = controller;
    await documentsController.ensureFreshByType(group.documentType);
    if (!context.mounted) return;
    await Navigator.push<void>(
      context,
      MaterialPageRoute<void>(
        builder: (_) => updateMode
            ? ViewDocumentScreen.update(
                controller: documentsController,
                documentType: group.documentType,
              )
            : ViewDocumentScreen.view(
                controller: documentsController,
                documentType: group.documentType,
              ),
      ),
    );
    // Soft-refresh expired signed URLs without blanking the list to Loading.
    await documentsController.ensureFreshList();
    if (!context.mounted) return;
    final refreshError = documentsController.errorMessage;
    if (refreshError != null && refreshError.isNotEmpty) {
      AppSnackBar.error(context, refreshError);
    }
  }

  @override
  Widget build(BuildContext context) {
    final groups = controller.groups;
    final approved = controller.approvedGroupCount;
    final total = controller.totalGroupCount;
    final progress = total == 0 ? 0.0 : approved / total;

    return Stack(
      children: [
        RefreshIndicator(
          color: AppColors.primary,
          onRefresh: () async {
            await controller.refresh();
            await controller.ensureFreshList();
          },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space16,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            children: [
              _InfoBanner(text: ProfileStrings.documentsSubtitle),
              const SizedBox(height: AppDimensions.space16),
              for (final group in groups) ...[
                _DocumentCard(
                  group: group,
                  onAction: group.canUpdate
                      ? () => _openGroup(context, group, updateMode: true)
                      : group.canView
                          ? () => _openGroup(context, group, updateMode: false)
                          : null,
                  actionLabel: group.canUpdate
                      ? ProfileStrings.documentsUpdateCta
                      : ProfileStrings.documentsViewCta,
                ),
                const SizedBox(height: AppDimensions.space12),
              ],
              const SizedBox(height: AppDimensions.space8),
              _VerificationStatusCard(
                approved: approved,
                total: total,
                progress: progress,
              ),
              const SizedBox(height: AppDimensions.space16),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.lock_outline_rounded,
                    size: AppDimensions.iconSm,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(width: AppDimensions.space8),
                  Flexible(
                    child: Text(
                      ProfileStrings.documentsSecureFooter,
                      textAlign: TextAlign.center,
                      style: AppTextStyles.caption(color: AppColors.textMuted),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (controller.isRefreshing)
          const Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: LinearProgressIndicator(
              minHeight: 2,
              color: AppColors.primary,
              backgroundColor: AppColors.brandLight,
            ),
          ),
      ],
    );
  }
}

class _InfoBanner extends StatelessWidget {
  const _InfoBanner({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.borderBrand),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.info_outline_rounded,
              color: AppColors.primary,
              size: AppDimensions.iconSm,
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                text,
                style: AppTextStyles.bodySmall(color: AppColors.onPrimaryFixed),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DocumentCard extends StatelessWidget {
  const _DocumentCard({
    required this.group,
    required this.actionLabel,
    this.onAction,
  });

  final DriverDocumentGroup group;
  final String actionLabel;
  final VoidCallback? onAction;

  IconData get _icon {
    return switch (group.documentType) {
      DriverDocumentType.drivingLicence => Icons.badge_outlined,
      DriverDocumentType.aadhaar => Icons.credit_card_outlined,
      DriverDocumentType.pan => Icons.article_outlined,
      DriverDocumentType.pcc => Icons.verified_user_outlined,
    };
  }

  @override
  Widget build(BuildContext context) {
    final preview = group.previewSide;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              child: SizedBox(
                width: 56,
                height: 56,
                child: preview != null &&
                        preview.isViewable &&
                        preview.isImage
                    ? Image.network(
                        preview.viewUrl!,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) =>
                            _ThumbFallback(icon: _icon),
                      )
                    : _ThumbFallback(icon: _icon),
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    group.displayName,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  _StatusLine(group: group),
                  if (group.rejectionReason != null) ...[
                    const SizedBox(height: AppDimensions.space4),
                    Text(
                      group.rejectionReason!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: AppTextStyles.caption(color: AppColors.errorText),
                    ),
                  ],
                ],
              ),
            ),
            if (onAction != null) ...[
              const SizedBox(width: AppDimensions.space8),
              FilledButton(
                onPressed: onAction,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: AppColors.onPrimary,
                  // AppTheme uses Size.fromHeight (infinite width) for full-bleed
                  // CTAs; override so this in-row action can lay out in a Row.
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppDimensions.space12,
                    vertical: AppDimensions.space8,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                ),
                child: Text(
                  actionLabel,
                  style: AppTextStyles.buttonMedium(
                    color: AppColors.onPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ThumbFallback extends StatelessWidget {
  const _ThumbFallback({required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.brandLight,
      child: Icon(icon, color: AppColors.primary, size: AppDimensions.iconMd),
    );
  }
}

class _StatusLine extends StatelessWidget {
  const _StatusLine({required this.group});

  final DriverDocumentGroup group;

  @override
  Widget build(BuildContext context) {
    final status = group.status;
    final (icon, color, label) = switch (status) {
      DocumentChecklistStatus.approved => (
          Icons.check_circle_rounded,
          AppColors.successText,
          _uploadedLabel(group),
        ),
      DocumentChecklistStatus.uploaded => (
          Icons.check_circle_outline_rounded,
          AppColors.successText,
          _uploadedLabel(group),
        ),
      DocumentChecklistStatus.reUploaded => (
          Icons.check_circle_outline_rounded,
          AppColors.successText,
          status.label,
        ),
      DocumentChecklistStatus.pendingReview => (
          Icons.hourglass_top_rounded,
          AppColors.warningText,
          status.label,
        ),
      DocumentChecklistStatus.pendingUpload => (
          Icons.hourglass_top_rounded,
          AppColors.warningText,
          status.label,
        ),
      DocumentChecklistStatus.rejected => (
          Icons.error_outline_rounded,
          AppColors.errorText,
          status.label,
        ),
      DocumentChecklistStatus.missing => (
          Icons.radio_button_unchecked,
          AppColors.textMuted,
          status.label,
        ),
    };

    return Row(
      children: [
        Icon(icon, size: 16, color: color),
        const SizedBox(width: AppDimensions.space4),
        Flexible(
          child: Text(
            label,
            style: AppTextStyles.caption(
              color: color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }

  String _uploadedLabel(DriverDocumentGroup group) {
    final at = group.latestSubmittedAt ?? group.latestReviewedAt;
    if (at == null) return group.status.label;
    return 'Uploaded ${_formatDayMonthYear(at)}';
  }
}

class _VerificationStatusCard extends StatelessWidget {
  const _VerificationStatusCard({
    required this.approved,
    required this.total,
    required this.progress,
  });

  final int approved;
  final int total;
  final double progress;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(
                  Icons.verified_rounded,
                  color: AppColors.primary,
                  size: AppDimensions.iconMd,
                ),
                const SizedBox(width: AppDimensions.space8),
                Expanded(
                  child: Text(
                    ProfileStrings.documentsVerificationStatus,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.space12,
                      vertical: AppDimensions.space6,
                    ),
                    child: Text(
                      ProfileStrings.documentsActiveCount(approved, total),
                      style: AppTextStyles.caption(
                        color: AppColors.onPrimary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppDimensions.space12),
            ClipRRect(
              borderRadius:
                  BorderRadius.circular(AppDimensions.progressBarRadius),
              child: LinearProgressIndicator(
                value: progress.clamp(0.0, 1.0),
                minHeight: 8,
                backgroundColor: AppColors.brandLight,
                color: AppColors.primary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

String _formatDayMonthYear(DateTime utc) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  final local = utc.toLocal();
  final day = local.day.toString().padLeft(2, '0');
  return '$day ${months[local.month - 1]} ${local.year}';
}
