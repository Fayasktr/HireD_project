import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/shared/widgets/dashed_border.dart';
import 'package:material_ui/material_ui.dart';

/// Square evidence photo slot — empty dashed / filled with retake.
class EvidencePhotoSlot extends StatelessWidget {
  const EvidencePhotoSlot({
    super.key,
    required this.label,
    this.imagePath,
    this.onTap,
    this.onRetake,
    this.isUploading = false,
  });

  final String label;
  final String? imagePath;
  final VoidCallback? onTap;
  final VoidCallback? onRetake;
  final bool isUploading;

  bool get _filled => imagePath != null && imagePath!.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(AppDimensions.radiusMd);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: AppTextStyles.fieldLabel()),
        const SizedBox(height: AppDimensions.space8),
        AspectRatio(
          aspectRatio: 1,
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: isUploading ? null : (_filled ? onRetake ?? onTap : onTap),
              borderRadius: radius,
              child: _filled
                  ? ClipRRect(
                      borderRadius: radius,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          Image.file(File(imagePath!), fit: BoxFit.cover),
                          if (isUploading)
                            Container(
                              color: AppColors.brandDeep.withValues(alpha: 0.55),
                              alignment: Alignment.center,
                              child: const SizedBox(
                                width: 24,
                                height: 24,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: AppColors.onPrimary,
                                ),
                              ),
                            )
                          else
                            Positioned(
                              right: 8,
                              bottom: 8,
                              child: Material(
                                color: AppColors.surface,
                                shape: const CircleBorder(),
                                child: InkWell(
                                  customBorder: const CircleBorder(),
                                  onTap: onRetake ?? onTap,
                                  child: const SizedBox(
                                    width: 28,
                                    height: 28,
                                    child: Icon(
                                      Icons.refresh,
                                      size: AppDimensions.iconXs,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    )
                  : DashedBorder(
                      color: AppColors.borderStrong,
                      strokeWidth: 1,
                      borderRadius: AppDimensions.radiusMd,
                      child: Container(
                        decoration: BoxDecoration(
                          color: AppColors.surfaceAlt,
                          borderRadius: radius,
                        ),
                        alignment: Alignment.center,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.photo_camera_outlined,
                              size: AppDimensions.iconMd,
                              color: AppColors.textMuted,
                            ),
                            const SizedBox(height: AppDimensions.space4),
                            Text(
                              'Tap to capture',
                              style: AppTextStyles.caption(),
                            ),
                          ],
                        ),
                      ),
                    ),
            ),
          ),
        ),
      ],
    );
  }
}
