import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Required multi-line description with live character count.
class ConcernDescriptionField extends StatelessWidget {
  const ConcernDescriptionField({
    super.key,
    required this.controller,
    required this.onChanged,
  });

  final TextEditingController controller;
  final ValueChanged<String> onChanged;

  int get _length => controller.text.trim().length;

  bool get _tooShort =>
      _length > 0 && _length < ConcernStrings.descriptionMinLength;

  @override
  Widget build(BuildContext context) {
    final length = controller.text.length;
    final countColor = _tooShort || length > ConcernStrings.descriptionMaxLength
        ? AppColors.error
        : AppColors.textMuted;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          ConcernStrings.descriptionLabel,
          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space6),
        TextField(
          controller: controller,
          onChanged: onChanged,
          minLines: 4,
          maxLines: 6,
          maxLength: ConcernStrings.descriptionMaxLength,
          maxLengthEnforcement: MaxLengthEnforcement.enforced,
          textCapitalization: TextCapitalization.sentences,
          textInputAction: TextInputAction.newline,
          style: AppTextStyles.bodyLarge(),
          decoration: InputDecoration(
            hintText: ConcernStrings.descriptionHint,
            hintStyle: AppTextStyles.bodyLarge(
              color: AppColors.textPlaceholder,
            ),
            counterText: '',
            filled: true,
            fillColor: AppColors.surfaceCard,
            contentPadding: const EdgeInsets.all(AppDimensions.space16),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              borderSide: const BorderSide(color: AppColors.borderDefault),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              borderSide: const BorderSide(color: AppColors.borderDefault),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              borderSide: const BorderSide(
                color: AppColors.primary,
                width: 1.5,
              ),
            ),
          ),
        ),
        const SizedBox(height: AppDimensions.space6),
        Row(
          children: [
            Expanded(
              child: Text(
                ConcernStrings.descriptionHelper,
                style: AppTextStyles.caption(color: AppColors.textMuted),
              ),
            ),
            Text(
              '$length/${ConcernStrings.descriptionMaxLength}',
              style: AppTextStyles.caption(color: countColor),
            ),
          ],
        ),
      ],
    );
  }
}
