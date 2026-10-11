import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

enum TripFilter { all, today, upcoming, ongoing, completed }

/// Horizontal trip filter chips (All / Today / Upcoming / …).
class TripFilterChips extends StatelessWidget {
  const TripFilterChips({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final TripFilter selected;
  final ValueChanged<TripFilter> onSelected;

  static const _labels = <TripFilter, String>{
    TripFilter.all: TripsStrings.filterAll,
    TripFilter.today: TripsStrings.filterToday,
    TripFilter.upcoming: TripsStrings.filterUpcoming,
    TripFilter.ongoing: TripsStrings.filterOngoing,
    TripFilter.completed: TripsStrings.filterCompleted,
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
        itemCount: TripFilter.values.length,
        separatorBuilder: (_, _) => const SizedBox(width: AppDimensions.space8),
        itemBuilder: (context, index) {
          final filter = TripFilter.values[index];
          final isSelected = filter == selected;
          return _Chip(
            label: _labels[filter]!,
            selected: isSelected,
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
      color: selected ? AppColors.primary : AppColors.surfaceCard,
      borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        child: Container(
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
            style: AppTextStyles.bodyMedium(
              color: selected ? AppColors.onPrimary : AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}
