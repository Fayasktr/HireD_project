import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_filter_chip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_filter.dart';
import 'package:flutter/material.dart';

export 'package:driver_app/features/trips/presentation/view_models/trip_filter.dart';

/// Horizontal trip filter chips (All / Today / Upcoming / …).
///
/// [counts] optionally shows how many trips sit behind each chip.
class TripFilterChips extends StatelessWidget {
  const TripFilterChips({
    super.key,
    required this.selected,
    required this.onSelected,
    this.counts = const {},
  });

  final TripFilter selected;
  final ValueChanged<TripFilter> onSelected;
  final Map<TripFilter, int> counts;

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
          return AppFilterChip(
            label: _labels[filter]!,
            selected: filter == selected,
            count: counts[filter],
            onTap: () => onSelected(filter),
          );
        },
      ),
    );
  }
}
