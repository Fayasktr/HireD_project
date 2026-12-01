import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/widgets/bank_verification_status_chip.dart';
import 'package:driver_app/features/profile/presentation/widgets/document_image_viewer.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_detail_row.dart';
import 'package:material_ui/material_ui.dart';

/// Read-only bank details layout matching Profile → Bank details design.
class BankDetailsReadonlySection extends StatelessWidget {
  const BankDetailsReadonlySection({
    super.key,
    required this.details,
  });

  final DriverBankDetails details;

  @override
  Widget build(BuildContext context) {
    final passbookUrl = details.passbookImageUrl?.trim();
    final overallReason = details.rejectionReason?.trim();
    final showStatus =
        details.verificationStatus != BankVerificationStatus.approved &&
            details.verificationStatus != BankVerificationStatus.unknown;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          ProfileStrings.bankDetailsSubtitle,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space12),
        const _BankInfoBanner(text: ProfileStrings.bankInfoBanner),
        if (showStatus) ...[
          const SizedBox(height: AppDimensions.space16),
          Row(
            children: [
              Expanded(
                child: Text(
                  ProfileStrings.bankVerificationStatusLabel,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textMuted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              BankVerificationStatusChip(status: details.verificationStatus),
            ],
          ),
        ],
        if (overallReason != null && overallReason.isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space12),
          _RejectionBanner(reason: overallReason),
        ],
        const SizedBox(height: AppDimensions.space20),
        Text(
          ProfileStrings.bankSectionAccountDetails.toUpperCase(),
          style: AppTextStyles.caption(
            color: AppColors.textMuted,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space8),
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            border: Border.all(color: AppColors.borderDefault),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space16,
            ),
            child: Column(
              children: [
                PersonalInfoDetailRow(
                  icon: Icons.person_outline_rounded,
                  label: ProfileStrings.labelAccountHolder,
                  value: details.accountHolderName,
                ),
                PersonalInfoDetailRow(
                  icon: Icons.credit_card_outlined,
                  label: ProfileStrings.labelAccountNumber,
                  value: details.accountNumberMasked,
                ),
                PersonalInfoDetailRow(
                  icon: Icons.account_balance_outlined,
                  label: ProfileStrings.labelIfsc,
                  value: details.ifscCode,
                  showDivider: false,
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: AppDimensions.space20),
        Text(
          ProfileStrings.bankSectionPassbookPhoto.toUpperCase(),
          style: AppTextStyles.caption(
            color: AppColors.textMuted,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space8),
        _PassbookReadonlyCard(
          imageUrl: passbookUrl,
          onView: passbookUrl != null && passbookUrl.isNotEmpty
              ? () => DocumentImageViewer.show(
                    context,
                    url: passbookUrl,
                    title: ProfileStrings.labelPassbookPhoto,
                  )
              : null,
        ),
      ],
    );
  }
}

class _BankInfoBanner extends StatelessWidget {
  const _BankInfoBanner({required this.text});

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

class _RejectionBanner extends StatelessWidget {
  const _RejectionBanner({required this.reason});

  final String reason;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.errorLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.errorBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              ProfileStrings.bankRejectionReasonTitle,
              style: AppTextStyles.caption(
                color: AppColors.errorText,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: AppDimensions.space4),
            Text(
              reason,
              style: AppTextStyles.bodySmall(color: AppColors.errorText),
            ),
          ],
        ),
      ),
    );
  }
}

class _PassbookReadonlyCard extends StatelessWidget {
  const _PassbookReadonlyCard({
    required this.imageUrl,
    this.onView,
  });

  final String? imageUrl;
  final VoidCallback? onView;

  @override
  Widget build(BuildContext context) {
    final hasImage = imageUrl != null && imageUrl!.isNotEmpty;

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
                child: hasImage
                    ? Image.network(
                        imageUrl!,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) =>
                            const _PassbookThumbFallback(),
                      )
                    : const _PassbookThumbFallback(),
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    ProfileStrings.labelPassbookImage,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space6),
                  if (hasImage)
                    const _UploadedBadge()
                  else
                    Text(
                      ProfileStrings.notProvided,
                      style: AppTextStyles.caption(
                        color: AppColors.textMuted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                ],
              ),
            ),
            if (onView != null) ...[
              const SizedBox(width: AppDimensions.space8),
              Material(
                color: AppColors.brandLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                child: InkWell(
                  onTap: onView,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.space12,
                      vertical: AppDimensions.space8,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.visibility_outlined,
                          size: 18,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: AppDimensions.space4),
                        Text(
                          ProfileStrings.bankViewPassbookCta,
                          style: AppTextStyles.buttonMedium(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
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

class _UploadedBadge extends StatelessWidget {
  const _UploadedBadge();

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.successLight,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.successBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space8,
          vertical: AppDimensions.space2,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.check_circle_rounded,
              size: 14,
              color: AppColors.successText,
            ),
            const SizedBox(width: AppDimensions.space4),
            Text(
              ProfileStrings.bankPassbookUploadedBadge,
              style: AppTextStyles.caption(
                color: AppColors.successText,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PassbookThumbFallback extends StatelessWidget {
  const _PassbookThumbFallback();

  @override
  Widget build(BuildContext context) {
    return const ColoredBox(
      color: AppColors.brandLight,
      child: Icon(
        Icons.menu_book_outlined,
        color: AppColors.primary,
        size: AppDimensions.iconMd,
      ),
    );
  }
}
