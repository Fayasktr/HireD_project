import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

enum HistoryErrorKind { noInternet, unauthorized, notFound, generic }

/// Icon + copy for a failed History request. Shared by the list and the
/// details screen so the same failure always reads the same way.
class HistoryErrorPresentation {
  const HistoryErrorPresentation({
    required this.kind,
    required this.icon,
    required this.title,
    required this.body,
  });

  final HistoryErrorKind kind;
  final IconData icon;
  final String title;
  final String body;

  static HistoryErrorKind kindOf(Failure? failure) {
    if (failure is NetworkFailure) return HistoryErrorKind.noInternet;
    if (failure is UnauthorizedFailure) return HistoryErrorKind.unauthorized;
    if (failure is NotFoundFailure) return HistoryErrorKind.notFound;
    return HistoryErrorKind.generic;
  }

  /// For the list screen.
  static HistoryErrorPresentation forList(Failure? failure) {
    final kind = kindOf(failure);
    switch (kind) {
      case HistoryErrorKind.noInternet:
        return const HistoryErrorPresentation(
          kind: HistoryErrorKind.noInternet,
          icon: Icons.wifi_off_rounded,
          title: HistoryStrings.errorNoInternet,
          body: HistoryStrings.listErrorBody,
        );
      case HistoryErrorKind.unauthorized:
        return HistoryErrorPresentation(
          kind: kind,
          icon: Icons.lock_outline_rounded,
          title: HistoryStrings.detailsErrorUnauthorizedTitle,
          body: failure?.message ?? HistoryStrings.listErrorUnauthorized,
        );
      case HistoryErrorKind.notFound:
      case HistoryErrorKind.generic:
        return HistoryErrorPresentation(
          kind: kind,
          icon: Icons.error_outline_rounded,
          title: HistoryStrings.listErrorTitle,
          body: failure?.message.isNotEmpty == true
              ? failure!.message
              : HistoryStrings.listErrorBody,
        );
    }
  }

  /// For the details screen.
  static HistoryErrorPresentation forDetails(Failure? failure) {
    final kind = kindOf(failure);
    switch (kind) {
      case HistoryErrorKind.noInternet:
        return const HistoryErrorPresentation(
          kind: HistoryErrorKind.noInternet,
          icon: Icons.wifi_off_rounded,
          title: HistoryStrings.errorTitle,
          body: HistoryStrings.errorNoInternet,
        );
      case HistoryErrorKind.unauthorized:
        return HistoryErrorPresentation(
          kind: kind,
          icon: Icons.lock_outline_rounded,
          title: HistoryStrings.detailsErrorUnauthorizedTitle,
          body: failure?.message ?? HistoryStrings.listErrorUnauthorized,
        );
      case HistoryErrorKind.notFound:
        return const HistoryErrorPresentation(
          kind: HistoryErrorKind.notFound,
          icon: Icons.search_off_rounded,
          title: HistoryStrings.notFoundTitle,
          body: HistoryStrings.notFoundBody,
        );
      case HistoryErrorKind.generic:
        return const HistoryErrorPresentation(
          kind: HistoryErrorKind.generic,
          icon: Icons.error_outline_rounded,
          title: HistoryStrings.errorTitle,
          body: HistoryStrings.errorBody,
        );
    }
  }
}
