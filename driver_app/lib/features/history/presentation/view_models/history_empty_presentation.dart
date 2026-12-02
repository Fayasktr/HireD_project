import 'package:driver_app/features/history/domain/value_objects/history_filter.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Copy + icon for an empty History list, chosen from the active filter and
/// period so a filtered-empty list never reads like "no trips ever".
class HistoryEmptyPresentation {
  const HistoryEmptyPresentation({
    required this.icon,
    required this.title,
    required this.body,
    required this.canClearFilters,
  });

  final IconData icon;
  final String title;
  final String body;

  /// Whether a "Clear filters" action makes sense (a filter or non-default
  /// period is narrowing the list).
  final bool canClearFilters;

  static HistoryEmptyPresentation from({
    required HistoryFilter filter,
    required bool isDefaultPeriod,
    required String periodLabel,
  }) {
    switch (filter) {
      case HistoryFilter.all:
        if (isDefaultPeriod) {
          return const HistoryEmptyPresentation(
            icon: Icons.route_outlined,
            title: HistoryStrings.emptyAllTitle,
            body: HistoryStrings.emptyAllBody,
            canClearFilters: false,
          );
        }
        return HistoryEmptyPresentation(
          icon: Icons.event_busy_outlined,
          title: HistoryStrings.emptyAllInPeriodTitle(periodLabel),
          body: HistoryStrings.emptyAllInPeriodBody,
          canClearFilters: true,
        );
      case HistoryFilter.completed:
        return const HistoryEmptyPresentation(
          icon: Icons.task_alt_outlined,
          title: HistoryStrings.emptyCompletedTitle,
          body: HistoryStrings.emptyCompletedBody,
          canClearFilters: true,
        );
      case HistoryFilter.issues:
        return const HistoryEmptyPresentation(
          icon: Icons.verified_outlined,
          title: HistoryStrings.emptyIssuesTitle,
          body: HistoryStrings.emptyIssuesBody,
          canClearFilters: true,
        );
    }
  }
}
