import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/shared/widgets/check_badge.dart';
import 'package:flutter/material.dart';

/// Lists every document with local / upload status for the consent screen.
class ConsentDocumentsCard extends StatelessWidget {
  const ConsentDocumentsCard({super.key, required this.controller});

  final DocumentOnboardingController controller;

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
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              OnboardingStrings.documentsSharingTitle,
              style: AppTextStyles.bodyMedium(
                color: AppColors.onSurface,
                fontWeight: FontWeight.w600,
              ),
            ),
            for (final type in DocumentType.values) ...[
              if (type.index > 0)
                const Divider(height: 1, color: AppColors.divider),
              _DocumentRow(
                name: OnboardingStrings.documentName(type),
                phase: controller.phaseFor(type),
                hasLocalImage: controller.isComplete(type),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({
    required this.name,
    required this.phase,
    required this.hasLocalImage,
  });

  final String name;
  final DocumentUploadPhase phase;
  final bool hasLocalImage;

  @override
  Widget build(BuildContext context) {
    final isUploading = phase == DocumentUploadPhase.uploading;
    final isUploaded = phase == DocumentUploadPhase.uploaded;
    final isFailed = phase == DocumentUploadPhase.failed;

    return SizedBox(
      height: AppDimensions.documentRowHeight,
      child: Row(
        children: [
          if (isUploading)
            const SizedBox.square(
              dimension: AppDimensions.checkBadgeSize,
              child: Padding(
                padding: EdgeInsets.all(2),
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else
            CheckBadge(
              color: isUploaded
                  ? AppColors.success
                  : (hasLocalImage
                      ? AppColors.success
                      : AppColors.borderStrong),
            ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Text(
              name,
              style: AppTextStyles.bodyMedium(
                color: AppColors.onSurface,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Text(
            _statusLabel(
              isUploading: isUploading,
              isUploaded: isUploaded,
              isFailed: isFailed,
              hasLocalImage: hasLocalImage,
            ),
            style: AppTextStyles.caption(
              color: isFailed ? AppColors.errorText : AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  String _statusLabel({
    required bool isUploading,
    required bool isUploaded,
    required bool isFailed,
    required bool hasLocalImage,
  }) {
    if (isUploading) return OnboardingStrings.documentUploading;
    if (isUploaded) return OnboardingStrings.documentUploaded;
    if (isFailed) return OnboardingStrings.documentUploadFailed;
    if (hasLocalImage) return OnboardingStrings.documentReady;
    return OnboardingStrings.documentMissing;
  }
}
