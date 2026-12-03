import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_filter_chip.dart';
import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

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
          return AppFilterChip(
            label: _labels[filter]!,
            selected: filter == selected,
            onTap: () => onSelected(filter),
          );
        },
      ),
    );
  }
}
