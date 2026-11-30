import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/required_field_label.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Editable payout account fields for Profile → Bank details.
class BankPayoutFormSection extends StatefulWidget {
  const BankPayoutFormSection({
    super.key,
    required this.currentAccountMasked,
    required this.holderNameController,
    required this.accountNumberController,
    required this.confirmAccountNumberController,
    required this.ifscController,
    required this.onChanged,
  });

  final String? currentAccountMasked;
  final TextEditingController holderNameController;
  final TextEditingController accountNumberController;
  final TextEditingController confirmAccountNumberController;
  final TextEditingController ifscController;
  final VoidCallback onChanged;

  @override
  State<BankPayoutFormSection> createState() => _BankPayoutFormSectionState();
}

class _BankPayoutFormSectionState extends State<BankPayoutFormSection> {
  bool _obscureAccount = true;
  bool _obscureConfirm = true;

  @override
  Widget build(BuildContext context) {
    final masked = widget.currentAccountMasked?.trim();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          ProfileStrings.sectionPayoutAccount,
          style: AppTextStyles.titleMedium(
            color: AppColors.textPrimary,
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
            padding: const EdgeInsets.all(AppDimensions.space16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (masked != null && masked.isNotEmpty) ...[
                  Text(
                    ProfileStrings.labelCurrentAccount,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textMuted,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Text(
                    masked,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  Text(
                    ProfileStrings.bankAccountReenterNote,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space16),
                ],
                const RequiredFieldLabel(
                  label: ProfileStrings.labelAccountHolder,
                  isRequired: true,
                ),
                const SizedBox(height: AppDimensions.space8),
                OnboardingPrefixedField(
                  controller: widget.holderNameController,
                  hintText: ProfileStrings.bankHolderHint,
                  prefixIcon: AppAssets.idCard,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: TextInputAction.next,
                  onChanged: (_) => widget.onChanged(),
                ),
                const SizedBox(height: AppDimensions.space16),
                const RequiredFieldLabel(
                  label: ProfileStrings.labelAccountNumber,
                  isRequired: true,
                ),
                const SizedBox(height: AppDimensions.space8),
                OnboardingPrefixedField(
                  controller: widget.accountNumberController,
                  hintText: ProfileStrings.bankAccountHint,
                  prefixIcon: AppAssets.hash,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  enableInteractiveSelection: false,
                  obscureText: _obscureAccount,
                  suffix: _VisibilityToggle(
                    obscure: _obscureAccount,
                    onPressed: () =>
                        setState(() => _obscureAccount = !_obscureAccount),
                  ),
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(18),
                  ],
                  onChanged: (_) => widget.onChanged(),
                ),
                const SizedBox(height: AppDimensions.space16),
                const RequiredFieldLabel(
                  label: ProfileStrings.labelConfirmAccountNumber,
                  isRequired: true,
                ),
                const SizedBox(height: AppDimensions.space8),
                OnboardingPrefixedField(
                  controller: widget.confirmAccountNumberController,
                  hintText: ProfileStrings.bankConfirmAccountHint,
                  prefixIcon: AppAssets.hash,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  enableInteractiveSelection: false,
                  obscureText: _obscureConfirm,
                  suffix: _VisibilityToggle(
                    obscure: _obscureConfirm,
                    onPressed: () =>
                        setState(() => _obscureConfirm = !_obscureConfirm),
                  ),
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(18),
                  ],
                  onChanged: (_) => widget.onChanged(),
                ),
                const SizedBox(height: AppDimensions.space16),
                const RequiredFieldLabel(
                  label: ProfileStrings.labelIfsc,
                  isRequired: true,
                ),
                const SizedBox(height: AppDimensions.space8),
                OnboardingPrefixedField(
                  controller: widget.ifscController,
                  hintText: ProfileStrings.bankIfscHint,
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
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _VisibilityToggle extends StatelessWidget {
  const _VisibilityToggle({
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
