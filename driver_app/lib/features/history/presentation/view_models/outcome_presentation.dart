import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Label + colors for an outcome badge (list + details).
class OutcomePresentation {
  const OutcomePresentation({
    required this.label,
    required this.fillColor,
    required this.textColor,
    required this.dotColor,
    required this.tone,
  });

  final String label;
  final Color fillColor;
  final Color textColor;
  final Color dotColor;
  final AppStatusTone tone;

  static const Color _successFill = AppColors.successLight;
  static const Color _neutralFill = AppColors.surfaceAlt;
  static const Color _errorFill = AppColors.errorFillTint;

  static OutcomePresentation from(TripOutcome outcome) {
    switch (outcome) {
      case TripOutcome.completed:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeCompleted,
          fillColor: _successFill,
          textColor: AppColors.successDark,
          dotColor: AppColors.success,
          tone: AppStatusTone.success,
        );
      case TripOutcome.closedByAdmin:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeClosedByHired,
          fillColor: AppColors.infoFillTint,
          textColor: AppColors.infoDark,
          dotColor: AppColors.info,
          tone: AppStatusTone.info,
        );
      case TripOutcome.released:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeReleased,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
          tone: AppStatusTone.neutral,
        );
      case TripOutcome.missed:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeMissed,
          fillColor: _errorFill,
          textColor: AppColors.errorDark,
          dotColor: AppColors.error,
          tone: AppStatusTone.error,
        );
      case TripOutcome.cancelled:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeCancelled,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
          tone: AppStatusTone.neutral,
        );
      case TripOutcome.unknown:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeUnknown,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
          tone: AppStatusTone.neutral,
        );
    }
  }
}
