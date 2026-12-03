import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';

/// Terms of Service / Privacy Policy acknowledgment line.
class TermsAndPrivacyText extends StatefulWidget {
  const TermsAndPrivacyText({
    super.key,
    this.onTermsTap,
    this.onPrivacyTap,
  });

  final VoidCallback? onTermsTap;
  final VoidCallback? onPrivacyTap;

  @override
  State<TermsAndPrivacyText> createState() => _TermsAndPrivacyTextState();
}

class _TermsAndPrivacyTextState extends State<TermsAndPrivacyText> {
  late final TapGestureRecognizer _termsRecognizer;
  late final TapGestureRecognizer _privacyRecognizer;

  @override
  void initState() {
    super.initState();
    _termsRecognizer = TapGestureRecognizer()
      ..onTap = () => widget.onTermsTap?.call();
    _privacyRecognizer = TapGestureRecognizer()
      ..onTap = () => widget.onPrivacyTap?.call();
  }

  @override
  void dispose() {
    _termsRecognizer.dispose();
    _privacyRecognizer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final linkStyle = AppTextStyles.bodyMedium(
      color: AppColors.textLink,
      fontWeight: FontWeight.w600,
    );

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space8),
      child: Text.rich(
        TextSpan(
          style: AppTextStyles.caption(color: AppColors.textSecondary),
          children: [
            const TextSpan(text: 'By continuing you agree to the '),
            TextSpan(
              text: 'Terms of Service',
              style: linkStyle,
              recognizer: _termsRecognizer,
            ),
            const TextSpan(text: ' and '),
            TextSpan(
              text: 'Privacy Policy',
              style: linkStyle,
              recognizer: _privacyRecognizer,
            ),
            const TextSpan(text: '.'),
          ],
        ),
        textAlign: TextAlign.center,
      ),
    );
  }
}
