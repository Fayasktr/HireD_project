import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/shared/widgets/dashed_border.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Layout of a [DocumentUploadSlot].
enum DocumentUploadSlotSize {
  /// Half-width slot used when a document has two sides.
  compact,

  /// Full-width slot used when a document has a single file.
  regular,
}

/// Tappable slot that shows an empty dashed state or the picked [image].
class DocumentUploadSlot extends StatelessWidget {
  const DocumentUploadSlot({
    super.key,
    required this.label,
    required this.size,
    required this.onTap,
    this.image,
    this.isLoading = false,
    this.onRemove,
  });

  final String label;
  final DocumentUploadSlotSize size;
  final VoidCallback onTap;
  final PickedDocumentImage? image;
  final bool isLoading;
  final VoidCallback? onRemove;

  double get _height => size == DocumentUploadSlotSize.compact
      ? AppDimensions.uploadSlotCompactHeight
      : AppDimensions.uploadSlotRegularHeight;

  @override
  Widget build(BuildContext context) {
    final picked = image;
    final radius = BorderRadius.circular(AppDimensions.radiusXl);

    final slot = DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: radius,
        boxShadow: [
          BoxShadow(
            color: AppColors.textPrimary.withValues(alpha: 0.05),
            offset: const Offset(0, 1),
            blurRadius: 2,
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: Material(
          color: Colors.transparent,
          child: Stack(
            fit: StackFit.expand,
            children: [
              InkWell(
                onTap: isLoading ? null : onTap,
                child: picked == null
                    ? _EmptySlotContent(label: label, size: size)
                    : _FilledSlotContent(image: picked, label: label),
              ),
              if (picked != null && onRemove != null)
                Positioned(
                  top: AppDimensions.space8,
                  right: AppDimensions.space8,
                  child: _RemoveButton(onPressed: isLoading ? null : onRemove),
                ),
              if (isLoading) const _LoadingOverlay(),
            ],
          ),
        ),
      ),
    );

    return Semantics(
      button: true,
      label: picked == null ? 'Upload $label' : 'Replace $label',
      child: SizedBox(
        height: _height,
        child: picked == null
            ? DashedBorder(
                color: AppColors.uploadSlotBorder,
                borderRadius: AppDimensions.radiusXl,
                child: slot,
              )
            : slot,
      ),
    );
  }
}

class _EmptySlotContent extends StatelessWidget {
  const _EmptySlotContent({required this.label, required this.size});

  final String label;
  final DocumentUploadSlotSize size;

  @override
  Widget build(BuildContext context) {
    final isCompact = size == DocumentUploadSlotSize.compact;

    return Padding(
      padding: const EdgeInsets.all(AppDimensions.space12),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          DecoratedBox(
            decoration: const BoxDecoration(
              color: AppColors.primaryFixed,
              shape: BoxShape.circle,
            ),
            child: SizedBox.square(
              dimension: isCompact
                  ? AppDimensions.uploadSlotCompactIconCircle
                  : AppDimensions.uploadSlotRegularIconCircle,
              child: Center(
                child: SvgPicture.asset(
                  isCompact ? AppAssets.upload : AppAssets.cloudUpload,
                ),
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            label,
            textAlign: TextAlign.center,
            style: isCompact
                ? AppTextStyles.bodyMedium(
                    color: AppColors.onSurface,
                    fontWeight: FontWeight.w600,
                  )
                : AppTextStyles.bodyLarge(
                    color: AppColors.onSurface,
                    fontWeight: FontWeight.w600,
                  ),
          ),
          SizedBox(
            height: isCompact ? AppDimensions.space2 : AppDimensions.space4,
          ),
          Text(
            OnboardingStrings.tapToUpload,
            style: isCompact
                ? AppTextStyles.overline(
                    color: AppColors.onSurfaceVariant,
                    fontWeight: FontWeight.w500,
                  )
                : AppTextStyles.bodySmall(
                    color: AppColors.onSurfaceVariant,
                    fontWeight: FontWeight.w500,
                  ),
          ),
        ],
      ),
    );
  }
}

class _FilledSlotContent extends StatelessWidget {
  const _FilledSlotContent({required this.image, required this.label});

  final PickedDocumentImage image;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        Image.file(
          File(image.path),
          fit: BoxFit.cover,
          errorBuilder: (context, error, stackTrace) => const ColoredBox(
            color: AppColors.surfaceContainerLow,
            child: Icon(
              Icons.broken_image_outlined,
              color: AppColors.textMuted,
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: ColoredBox(
            color: AppColors.modalScrim,
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space12,
                vertical: AppDimensions.space6,
              ),
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.caption(
                  color: AppColors.onPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _RemoveButton extends StatelessWidget {
  const _RemoveButton({required this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: OnboardingStrings.removeImage,
      child: Material(
        color: AppColors.modalScrim,
        shape: const CircleBorder(),
        child: InkWell(
          onTap: onPressed,
          customBorder: const CircleBorder(),
          child: const SizedBox.square(
            dimension: AppDimensions.removeButtonSize,
            child: Icon(
              Icons.close_rounded,
              size: AppDimensions.iconSm,
              color: AppColors.onPrimary,
            ),
          ),
        ),
      ),
    );
  }
}

class _LoadingOverlay extends StatelessWidget {
  const _LoadingOverlay();

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.surfaceCard.withValues(alpha: 0.8),
      child: const Center(
        child: SizedBox.square(
          dimension: AppDimensions.iconMd,
          child: CircularProgressIndicator(strokeWidth: 2),
        ),
      ),
    );
  }
}
