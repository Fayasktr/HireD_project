import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/history_error_presentation.dart';
import 'package:material_ui/material_ui.dart';

/// Full-area error for History screens. The tone and the action follow the
/// failure: offline/server errors retry, not-found goes back.
class HistoryErrorView extends StatelessWidget {
  const HistoryErrorView({
    super.key,
    required this.presentation,
    required this.onRetry,
    this.onBack,
  });

  final HistoryErrorPresentation presentation;
  final VoidCallback onRetry;

  /// Used for the not-found kind, where retrying cannot help.
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final goBack =
        presentation.kind == HistoryErrorKind.notFound && onBack != null;

    final tone = switch (presentation.kind) {
      HistoryErrorKind.noInternet => StateTone.warning,
      HistoryErrorKind.unauthorized => StateTone.info,
      HistoryErrorKind.notFound => StateTone.neutral,
      HistoryErrorKind.generic => StateTone.error,
    };

    return StateMessageView(
      icon: presentation.icon,
      tone: tone,
      title: presentation.title,
      body: presentation.body,
      actionLabel:
          goBack ? HistoryStrings.backToHistory : HistoryStrings.tryAgain,
      actionIcon: goBack ? Icons.arrow_back_rounded : Icons.refresh_rounded,
      onAction: goBack ? onBack : onRetry,
    );
  }
}
