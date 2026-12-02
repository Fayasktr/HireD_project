import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Home-tab load failure: Retry plus a Profile escape so drivers are never
/// stuck on a session/server error with only a dead retry loop.
class HomeLoadErrorView extends StatelessWidget {
  const HomeLoadErrorView({
    super.key,
    required this.message,
    required this.onRetry,
    this.onGoToProfile,
  });

  final String message;
  final VoidCallback onRetry;

  /// Defaults to dispatching [OpenProfileTabNotification] to the shell.
  final VoidCallback? onGoToProfile;

  @override
  Widget build(BuildContext context) {
    return StateMessageView(
      icon: Icons.lock_outline_rounded,
      tone: StateTone.info,
      title: message,
      body: HomeStrings.sessionEscapeGuidance,
      actionLabel: HomeStrings.retry,
      actionIcon: Icons.refresh_rounded,
      onAction: onRetry,
      secondaryLabel: HomeStrings.goToProfile,
      onSecondary: onGoToProfile ??
          () => const OpenProfileTabNotification().dispatch(context),
    );
  }
}
