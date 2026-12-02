import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Label + optional helper text wrapping a form control.
class LabeledField extends StatelessWidget {
  const LabeledField({
    super.key,
    required this.label,
    required this.child,
    this.helperText,
  });

  final String label;
  final Widget child;
  final String? helperText;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.fieldLabel(color: AppColors.textPrimary)),
        const SizedBox(height: AppDimensions.space8),
        child,
        if (helperText != null) ...[
          const SizedBox(height: AppDimensions.space6),
          Text(helperText!, style: AppTextStyles.caption()),
        ],
      ],
    );
  }
}
