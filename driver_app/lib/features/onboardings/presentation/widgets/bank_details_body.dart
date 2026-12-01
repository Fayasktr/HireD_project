import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/document_upload_slot.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/encryption_banner.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_hero.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/photo_tips_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/required_field_label.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/upload_format_note.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/why_we_need_this_card.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Scrollable bank / passbook form matching document-upload styling.
class BankDetailsBody extends StatefulWidget {
  const BankDetailsBody({
    super.key,
    required this.passbookImage,
    required this.isPickingPassbook,
    required this.onPassbookTap,
    required this.onRemovePassbook,
    required this.holderNameController,
    required this.accountNumberController,
    required this.confirmAccountNumberController,
    required this.ifscController,
    required this.onChanged,
  });

  final PickedDocumentImage? passbookImage;
  final bool isPickingPassbook;
  final VoidCallback onPassbookTap;
  final VoidCallback onRemovePassbook;
  final TextEditingController holderNameController;
  final TextEditingController accountNumberController;
  final TextEditingController confirmAccountNumberController;
  final TextEditingController ifscController;
  final VoidCallback onChanged;

  @override
  State<BankDetailsBody> createState() => _BankDetailsBodyState();
}

class _BankDetailsBodyState extends State<BankDetailsBody> {
  bool _obscureAccountNumber = true;
  bool _obscureConfirmAccountNumber = true;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space20,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const OnboardingHero(
            icon: AppAssets.idCard,
            title: OnboardingStrings.bankTitle,
            subtitle: OnboardingStrings.bankSubtitle,
          ),
          const SizedBox(height: AppDimensions.space20),
          const WhyWeNeedThisCard(
            message: OnboardingStrings.bankWhyWeNeedThis,
          ),
          const SizedBox(height: AppDimensions.space20),
          const RequiredFieldLabel(
            label: OnboardingStrings.bankPassbookLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          DocumentUploadSlot(
            label: OnboardingStrings.bankPassbookHint,
            size: DocumentUploadSlotSize.regular,
            image: widget.passbookImage,
            isLoading: widget.isPickingPassbook,
            onTap: widget.onPassbookTap,
            onRemove:
                widget.passbookImage == null ? null : widget.onRemovePassbook,
          ),
          const SizedBox(height: AppDimensions.space12),
          const UploadFormatNote(),
          const SizedBox(height: AppDimensions.space20),
          const RequiredFieldLabel(
            label: OnboardingStrings.bankHolderNameLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: widget.holderNameController,
            hintText: OnboardingStrings.bankHolderNameHint,
            prefixIcon: AppAssets.idCard,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            onChanged: (_) => widget.onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.bankAccountNumberLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: widget.accountNumberController,
            hintText: OnboardingStrings.bankAccountNumberHint,
            prefixIcon: AppAssets.hash,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.next,
            enableInteractiveSelection: false,
            obscureText: _obscureAccountNumber,
            suffix: _AccountVisibilityToggle(
              obscure: _obscureAccountNumber,
              onPressed: () => setState(
                () => _obscureAccountNumber = !_obscureAccountNumber,
              ),
            ),
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(18),
            ],
            onChanged: (_) => widget.onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.bankConfirmAccountNumberLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: widget.confirmAccountNumberController,
            hintText: OnboardingStrings.bankConfirmAccountNumberHint,
            prefixIcon: AppAssets.hash,
            keyboardType: TextInputType.number,
            textInputAction: TextInputAction.next,
            enableInteractiveSelection: false,
            obscureText: _obscureConfirmAccountNumber,
            suffix: _AccountVisibilityToggle(
              obscure: _obscureConfirmAccountNumber,
              onPressed: () => setState(
                () => _obscureConfirmAccountNumber =
                    !_obscureConfirmAccountNumber,
              ),
            ),
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(18),
            ],
            onChanged: (_) => widget.onChanged(),
          ),
          const SizedBox(height: AppDimensions.space16),
          const RequiredFieldLabel(
            label: OnboardingStrings.bankIfscLabel,
            isRequired: true,
          ),
          const SizedBox(height: AppDimensions.space8),
          OnboardingPrefixedField(
            controller: widget.ifscController,
            hintText: OnboardingStrings.bankIfscHint,
            prefixIcon: AppAssets.file,
            textCapitalization: TextCapitalization.characters,
            textInputAction: TextInputAction.done,
            inputFormatters: [
              FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
              LengthLimitingTextInputFormatter(11),
              _UpperCaseFormatter(),
            ],
            onChanged: (_) => widget.onChanged(),
          ),
          const SizedBox(height: AppDimensions.space20),
          const EncryptionBanner(tag: 'DPDP Compliant'),
          const SizedBox(height: AppDimensions.space20),
          const PhotoTipsCard(tips: OnboardingStrings.bankPassbookTips),
        ],
      ),
    );
  }
}

class _AccountVisibilityToggle extends StatelessWidget {
  const _AccountVisibilityToggle({
    required this.obscure,
    required this.onPressed,
  });

  final bool obscure;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: onPressed,
      tooltip: obscure ? 'Show account number' : 'Hide account number',
      icon: Icon(
        obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
        size: AppDimensions.iconSm,
        color: AppColors.textMuted,
      ),
    );
  }
}

class _UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    return newValue.copyWith(
      text: newValue.text.toUpperCase(),
      selection: newValue.selection,
    );
  }
}
