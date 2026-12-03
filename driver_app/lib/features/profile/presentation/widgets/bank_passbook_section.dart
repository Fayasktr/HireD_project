import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_slot.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Passbook photo preview + change controls for Profile → Bank details.
class BankPassbookSection extends StatelessWidget {
  const BankPassbookSection({
    super.key,
    required this.remoteImageUrl,
    required this.pendingImage,
    required this.isPicking,
    required this.onChangePhoto,
    required this.onClearPending,
    required this.onSavePassbook,
    required this.isSaving,
  });

  final String? remoteImageUrl;
  final PickedDocumentImage? pendingImage;
  final bool isPicking;
  final VoidCallback onChangePhoto;
  final VoidCallback onClearPending;
  final VoidCallback onSavePassbook;
  final bool isSaving;

  @override
  Widget build(BuildContext context) {
    final pending = pendingImage;
    final remoteUrl = remoteImageUrl?.trim();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          ProfileStrings.sectionPassbook,
          style: AppTextStyles.titleMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space8),
        if (pending != null)
          DocumentUploadSlot(
            label: ProfileStrings.bankChangePassbookLabel,
            size: DocumentUploadSlotSize.regular,
            image: pending,
            isLoading: isPicking,
            onTap: onChangePhoto,
            onRemove: onClearPending,
          )
        else if (remoteUrl != null && remoteUrl.isNotEmpty)
          _RemotePassbookPreview(
            imageUrl: remoteUrl,
            onChangePhoto: onChangePhoto,
            isPicking: isPicking,
          )
        else
          DocumentUploadSlot(
            label: ProfileStrings.labelPassbookPhoto,
            size: DocumentUploadSlotSize.regular,
            isLoading: isPicking,
            onTap: onChangePhoto,
          ),
        if (pending != null) ...[
          const SizedBox(height: AppDimensions.space12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              onPressed: isSaving ? null : onSavePassbook,
              child: Text(ProfileStrings.bankSavePassbookLabel),
            ),
          ),
        ],
      ],
    );
  }
}

class _RemotePassbookPreview extends StatelessWidget {
  const _RemotePassbookPreview({
    required this.imageUrl,
    required this.onChangePhoto,
    required this.isPicking,
  });

  final String imageUrl;
  final VoidCallback onChangePhoto;
  final bool isPicking;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            child: AspectRatio(
              aspectRatio: 16 / 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.network(
                    imageUrl,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) => const Center(
                      child: Padding(
                        padding: EdgeInsets.all(AppDimensions.space16),
                        child: Text(ProfileStrings.passbookImageUnavailable),
                      ),
                    ),
                    loadingBuilder: (context, child, progress) {
                      if (progress == null) return child;
                      return const Center(child: CircularProgressIndicator());
                    },
                  ),
                  if (isPicking)
                    ColoredBox(
                      color: AppColors.textPrimary.withValues(alpha: 0.4),
                      child: const Center(child: CircularProgressIndicator()),
                    ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: AppDimensions.space12),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: isPicking ? null : onChangePhoto,
            icon: const Icon(Icons.photo_camera_outlined),
            label: const Text(ProfileStrings.bankChangePassbookLabel),
          ),
        ),
      ],
    );
  }
}
