import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/shared/widgets/check_badge.dart';
import 'package:flutter/material.dart';

/// Lists every document with whether it has been uploaded.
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
                isUploaded: controller.isComplete(type),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.name, required this.isUploaded});

  final String name;
  final bool isUploaded;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: AppDimensions.documentRowHeight,
      child: Row(
        children: [
          CheckBadge(
            color: isUploaded ? AppColors.success : AppColors.borderStrong,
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
            isUploaded
                ? OnboardingStrings.documentUploaded
                : OnboardingStrings.documentMissing,
            style: AppTextStyles.caption(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
