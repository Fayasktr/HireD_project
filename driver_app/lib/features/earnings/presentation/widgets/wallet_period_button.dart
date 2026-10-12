import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:flutter/material.dart';

/// Month filter. Phase 1 only offers the period shown in the design.
class WalletPeriodButton extends StatelessWidget {
  const WalletPeriodButton({
    super.key,
    required this.label,
    required this.enabled,
    required this.onSelected,
  });

  final String label;
  final bool enabled;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final pill = _PeriodPill(label: label, enabled: enabled);

    if (!enabled) return pill;

    return PopupMenuButton<String>(
      tooltip: EarningsStrings.thisMonth,
      onSelected: onSelected,
      itemBuilder: (context) => const [
        PopupMenuItem<String>(
          value: EarningsStrings.thisMonth,
          height: 48,
          child: Text(EarningsStrings.thisMonth),
        ),
      ],
      child: pill,
    );
  }
}

class _PeriodPill extends StatelessWidget {
  const _PeriodPill({required this.label, required this.enabled});

  final String label;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final color = enabled ? AppColors.textPrimary : AppColors.textDisabled;

    return ConstrainedBox(
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.surfaceCard,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(label, style: AppTextStyles.chipLabel(color: color)),
              const SizedBox(width: AppDimensions.space4),
              Icon(
                Icons.keyboard_arrow_down_rounded,
                size: AppDimensions.iconMd,
                color: enabled
                    ? AppColors.textSecondary
                    : AppColors.textDisabled,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
