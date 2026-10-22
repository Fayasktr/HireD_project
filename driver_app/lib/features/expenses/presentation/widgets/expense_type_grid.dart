import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:flutter/material.dart';

class ExpenseTypeGrid extends StatelessWidget {
  const ExpenseTypeGrid({
    super.key,
    required this.selected,
    required this.onSelected,
    this.enabled = true,
  });

  final String selected;
  final ValueChanged<String> onSelected;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    const types = [
      (ExpensesStrings.fuel, Icons.local_gas_station_outlined),
      (ExpensesStrings.toll, Icons.toll_outlined),
      (ExpensesStrings.parking, Icons.local_parking_rounded),
      (ExpensesStrings.other, Icons.more_horiz_rounded),
    ];

    return Row(
      children: [
        for (var i = 0; i < types.length; i++) ...[
          if (i > 0) const SizedBox(width: AppDimensions.space8),
          Expanded(
            child: _TypeTile(
              label: types[i].$1,
              icon: types[i].$2,
              selected: selected == types[i].$1,
              enabled: enabled,
              onTap: () => onSelected(types[i].$1),
            ),
          ),
        ],
      ],
    );
  }
}

class _TypeTile extends StatelessWidget {
  const _TypeTile({
    required this.label,
    required this.icon,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final iconColor = enabled ? AppColors.primaryDark : AppColors.textMuted;
    final labelColor = enabled ? AppColors.primaryDark : AppColors.textMuted;

    return Material(
      color: enabled ? AppColors.brandLight : AppColors.buttonDisabledFill,
      borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Container(
          constraints: const BoxConstraints(minHeight: 72),
          padding: const EdgeInsets.symmetric(vertical: AppDimensions.space8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            border: Border.all(
              color: selected && enabled ? AppColors.primary : Colors.transparent,
              width: 2,
            ),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, color: iconColor, size: 22),
              const SizedBox(height: AppDimensions.space4),
              Text(
                label,
                style: AppTextStyles.caption(
                  color: labelColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
