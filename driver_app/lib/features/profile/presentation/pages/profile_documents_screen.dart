import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:flutter/material.dart';

/// Profile → Documents (profile documents API).
class ProfileDocumentsScreen extends StatefulWidget {
  const ProfileDocumentsScreen({
    super.key,
    required this.controller,
  });

  final ProfileDocumentsController controller;

  @override
  State<ProfileDocumentsScreen> createState() => _ProfileDocumentsScreenState();
}

class _ProfileDocumentsScreenState extends State<ProfileDocumentsScreen> {
  @override
  void initState() {
    super.initState();
    widget.controller.load();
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

  @override
  Widget build(BuildContext context) {
    final documents = controller.documents;

    return RefreshIndicator(
      onRefresh: controller.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space8,
          AppDimensions.screenPaddingH,
          AppDimensions.screenPaddingBottom,
        ),
        children: [
          Text(
            ProfileStrings.documentsSubtitle,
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
                for (var i = 0; i < documents.length; i++) ...[
                  if (i > 0)
                    const Divider(
                      height: 1,
                      color: AppColors.borderDefault,
                    ),
                  _DocumentRow(document: documents[i]),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.document});

  final DriverDocument document;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  document.displayName,
                  style: AppTextStyles.bodyLarge(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (document.rejectionReason != null &&
                    document.rejectionReason!.isNotEmpty) ...[
                  const SizedBox(height: AppDimensions.space4),
                  Text(
                    '${HomeStrings.rejectionPrefix}${document.rejectionReason}',
                    style: AppTextStyles.bodySmall(
                      color: AppColors.errorText,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          Text(
            document.status.label,
            style: AppTextStyles.caption(
              color: _statusColor(document.status),
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Color _statusColor(DocumentChecklistStatus status) {
    return switch (status) {
      DocumentChecklistStatus.approved => AppColors.successText,
      DocumentChecklistStatus.rejected => AppColors.errorText,
      DocumentChecklistStatus.missing => AppColors.textMuted,
      DocumentChecklistStatus.pendingUpload ||
      DocumentChecklistStatus.uploaded ||
      DocumentChecklistStatus.pendingReview =>
        AppColors.warningText,
    };
  }
}
