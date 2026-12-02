import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Bottom sheet asking whether to use the camera or the gallery.
class ImageSourceSheet extends StatelessWidget {
  const ImageSourceSheet({super.key});

  /// Shows the sheet and resolves to the chosen source, or `null` if dismissed.
  static Future<ImagePickSource?> show(BuildContext context) {
    return showModalBottomSheet<ImagePickSource>(
      context: context,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.space24),
        ),
      ),
      builder: (_) => const ImageSourceSheet(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space12,
          AppDimensions.screenPaddingH,
          AppDimensions.space16,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const _Grabber(),
            const SizedBox(height: AppDimensions.space16),
            Text(
              OnboardingStrings.chooseSourceTitle,
              style: AppTextStyles.titleMedium(color: AppColors.onSurface),
            ),
            const SizedBox(height: AppDimensions.space8),
            const _SourceOption(
              icon: Icons.photo_camera_outlined,
              label: OnboardingStrings.takePhoto,
              source: ImagePickSource.camera,
            ),
            const _SourceOption(
              icon: Icons.photo_library_outlined,
              label: OnboardingStrings.chooseFromGallery,
              source: ImagePickSource.gallery,
            ),
          ],
        ),
      ),
    );
  }
}

class _Grabber extends StatelessWidget {
  const _Grabber();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.dragHandle,
          borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
        ),
        child: const SizedBox(
          width: AppDimensions.uploadSlotCompactIconCircle,
          height: AppDimensions.space4,
        ),
      ),
    );
  }
}

class _SourceOption extends StatelessWidget {
  const _SourceOption({
    required this.icon,
    required this.label,
    required this.source,
  });

  final IconData icon;
  final String label;
  final ImagePickSource source;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: DecoratedBox(
        decoration: const BoxDecoration(
          color: AppColors.primaryFixed,
          shape: BoxShape.circle,
        ),
        child: SizedBox.square(
          dimension: AppDimensions.uploadSlotCompactIconCircle,
          child: Icon(icon, size: AppDimensions.iconMd, color: AppColors.primary),
        ),
      ),
      title: Text(
        label,
        style: AppTextStyles.bodyLarge(
          color: AppColors.onSurface,
          fontWeight: FontWeight.w600,
        ),
      ),
      onTap: () => Navigator.pop(context, source),
    );
  }
}
