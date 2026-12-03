import 'package:driver_app/features/history/presentation/view_models/outcome_presentation.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Shared outcome pill for History list cards and details header.
class OutcomeBadge extends StatelessWidget {
  const OutcomeBadge({
    super.key,
    required this.presentation,
  });

  final OutcomePresentation presentation;

  @override
  Widget build(BuildContext context) {
    final icon = switch (presentation.tone) {
      AppStatusTone.success => Icons.check_circle_outline_rounded,
      AppStatusTone.warning => Icons.warning_amber_outlined,
      AppStatusTone.error => Icons.cancel_outlined,
      AppStatusTone.info => Icons.info_outline_rounded,
      AppStatusTone.neutral => Icons.remove_circle_outline_rounded,
    };

    return AppStatusBadge(
      label: presentation.label,
      tone: presentation.tone,
      icon: icon,
    );
  }
}
