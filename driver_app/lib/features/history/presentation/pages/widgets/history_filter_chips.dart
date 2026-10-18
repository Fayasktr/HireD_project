import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:flutter/material.dart';

/// Horizontal trip-history filter chips (All / Completed / Issues).
class HistoryFilterChips extends StatelessWidget {
  const HistoryFilterChips({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final HistoryFilter selected;
  final ValueChanged<HistoryFilter> onSelected;

  static const _labels = <HistoryFilter, String>{
    HistoryFilter.all: HistoryStrings.filterAll,
    HistoryFilter.completed: HistoryStrings.filterCompleted,
    HistoryFilter.issues: HistoryStrings.filterIssues,
  };

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 42,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        itemCount: HistoryFilter.values.length,
        separatorBuilder: (_, _) => const SizedBox(width: AppDimensions.space8),
        itemBuilder: (context, index) {
          final filter = HistoryFilter.values[index];
          return _Chip(
            label: _labels[filter]!,
            selected: filter == selected,
            onTap: () => onSelected(filter),
          );
        },
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected
          ? AppColors.chipSelectedBackground
          : AppColors.surfaceCard,
      borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        child: Container(
          constraints: const BoxConstraints(minHeight: 36),
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
            vertical: AppDimensions.space8,
          ),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
            border: selected
                ? null
                : Border.all(color: AppColors.borderDefault),
          ),
          child: Text(
            label,
            style: AppTextStyles.chipLabel(
              color: selected
                  ? AppColors.chipSelectedText
                  : AppColors.textPrimary,
            ),
          ),
        ),
      ),
    );
  }
}
