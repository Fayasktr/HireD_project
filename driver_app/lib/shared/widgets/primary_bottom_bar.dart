import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/theme/app_colors.dart';
import 'package:flutter/material.dart';

/// Sticky bottom bar with a primary [FilledButton] action.
class PrimaryBottomBar extends StatelessWidget {
  const PrimaryBottomBar({
    super.key,
    required this.label,
    required this.onPressed,
    this.enabled = true,
  });

  final String label;
  final VoidCallback onPressed;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV,
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV + bottomInset,
      ),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        border: const Border(
          top: BorderSide(color: AppColors.borderDefault),
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.textPrimary.withValues(alpha: 0.06),
            offset: const Offset(0, -4),
            blurRadius: 16,
          ),
        ],
      ),
      child: FilledButton(
        onPressed: enabled ? onPressed : null,
        child: Text(label),
      ),
    );
  }
}
