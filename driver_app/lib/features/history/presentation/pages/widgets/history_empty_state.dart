import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/history_empty_presentation.dart';
import 'package:material_ui/material_ui.dart';

/// Empty History list. Offers "Clear filters" when a filter or period is
/// narrowing the list.
class HistoryEmptyState extends StatelessWidget {
  const HistoryEmptyState({
    super.key,
    required this.presentation,
    required this.onClearFilters,
  });

  final HistoryEmptyPresentation presentation;
  final VoidCallback onClearFilters;

  @override
  Widget build(BuildContext context) {
    return StateMessageView(
      icon: presentation.icon,
      tone: StateTone.brand,
      title: presentation.title,
      body: presentation.body,
      secondaryLabel:
          presentation.canClearFilters ? HistoryStrings.clearFilters : null,
      onSecondary: presentation.canClearFilters ? onClearFilters : null,
    );
  }
}
