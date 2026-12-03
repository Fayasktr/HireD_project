import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Outlined text field with a leading SVG icon, matching onboarding form fields.
class OnboardingPrefixedField extends StatelessWidget {
  const OnboardingPrefixedField({
    super.key,
    required this.controller,
    required this.hintText,
    required this.prefixIcon,
    this.keyboardType,
    this.textCapitalization = TextCapitalization.none,
    this.textInputAction,
    this.inputFormatters,
    this.onChanged,
    this.readOnly = false,
    this.enabled = true,
    this.enableInteractiveSelection = true,
    this.obscureText = false,
    this.onTap,
    this.suffix,
  });

  final TextEditingController controller;
  final String hintText;
  final String prefixIcon;
  final TextInputType? keyboardType;
  final TextCapitalization textCapitalization;
  final TextInputAction? textInputAction;
  final List<TextInputFormatter>? inputFormatters;
  final ValueChanged<String>? onChanged;
  final bool readOnly;
  final bool enabled;

  /// When false, blocks copy/paste/select for sensitive fields.
  final bool enableInteractiveSelection;
  final bool obscureText;
  final VoidCallback? onTap;
  final Widget? suffix;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: controller,
      keyboardType: keyboardType,
      textCapitalization: textCapitalization,
      textInputAction: textInputAction,
      inputFormatters: inputFormatters,
      onChanged: onChanged,
      readOnly: readOnly,
      enabled: enabled,
      obscureText: obscureText,
      enableInteractiveSelection: enableInteractiveSelection,
      onTap: onTap,
      style: AppTextStyles.bodyLarge(
        color: enabled ? AppColors.textPrimary : AppColors.textDisabled,
      ).copyWith(
        letterSpacing: textCapitalization == TextCapitalization.characters
            ? 1.0
            : null,
      ),
      decoration: InputDecoration(
        hintText: hintText,
        prefixIcon: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space12,
          ),
          child: SizedBox.square(
            dimension: AppDimensions.iconSm,
            child: SvgPicture.asset(prefixIcon, fit: BoxFit.contain),
          ),
        ),
        prefixIconConstraints: const BoxConstraints(
          minWidth: AppDimensions.space32 + AppDimensions.space8,
          minHeight: AppDimensions.inputHeight,
        ),
        suffixIcon: suffix,
      ),
    );
  }
}
