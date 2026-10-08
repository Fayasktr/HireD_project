import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:flutter/material.dart';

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
    final textTheme = Theme.of(context).textTheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelMedium),
        const SizedBox(height: AppDimensions.space8),
        child,
        if (helperText != null) ...[
          const SizedBox(height: AppDimensions.space6),
          Text(helperText!, style: textTheme.labelSmall),
        ],
      ],
    );
  }
}
