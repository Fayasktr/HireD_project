import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
import 'package:driver_app/core/widgets/state_message_view.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/view_models/trips_body_state.dart';
import 'package:material_ui/material_ui.dart';

/// Full-area error for the Trips tab. Picks icon and copy from the error
/// kind: offline, session expired or a generic failure.
///
/// All kinds offer a Profile escape so drivers can reach the existing logout
/// flow instead of retrying forever. Unauthorized uses the session-escape
/// guidance copy.
class TripsErrorView extends StatelessWidget {
  const TripsErrorView({
    super.key,
    required this.kind,
    required this.onRetry,
    this.message,
    this.title,
    this.onGoToProfile,
  });

  final TripsErrorKind kind;
  final VoidCallback onRetry;

  /// Server/failure message; used as the body for generic errors.
  final String? message;

  /// Overrides the generic title (e.g. for a profile-load failure).
  final String? title;

  /// Defaults to dispatching [OpenProfileTabNotification] to the shell.
  final VoidCallback? onGoToProfile;

  @override
  Widget build(BuildContext context) {
    final failureMessage = message;
    final (icon, tone, resolvedTitle, body) = switch (kind) {
      TripsErrorKind.noInternet => (
          Icons.wifi_off_rounded,
          StateTone.warning,
          TripsStrings.errorNoInternetTitle,
          TripsStrings.errorNoInternetBody,
        ),
      TripsErrorKind.unauthorized => (
          Icons.lock_outline_rounded,
          StateTone.info,
          TripsStrings.errorUnauthorizedTitle,
          TripsStrings.sessionEscapeGuidance,
        ),
      TripsErrorKind.generic => (
          Icons.cloud_off_rounded,
          StateTone.error,
          title ?? TripsStrings.errorTitle,
          (failureMessage != null && failureMessage.isNotEmpty)
              ? failureMessage
              : TripsStrings.errorBody,
        ),
    };

    return StateMessageView(
      icon: icon,
      tone: tone,
      title: resolvedTitle,
      body: body,
      actionLabel: TripsStrings.tryAgain,
      onAction: onRetry,
      secondaryLabel: TripsStrings.goToProfile,
      onSecondary: onGoToProfile ??
          () => const OpenProfileTabNotification().dispatch(context),
    );
  }
}
