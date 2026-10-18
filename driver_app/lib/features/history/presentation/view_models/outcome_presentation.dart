import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:flutter/material.dart';

/// Label + colors for an outcome badge (list + details).
class OutcomePresentation {
  const OutcomePresentation({
    required this.label,
    required this.fillColor,
    required this.textColor,
    required this.dotColor,
  });

  final String label;
  final Color fillColor;
  final Color textColor;
  final Color dotColor;

  /// Success tint ≈ rgba(16,185,129,0.12)
  static const Color _successFill = Color(0x1F10B981);

  /// Neutral slate fill `#F1F5F9`
  static const Color _neutralFill = Color(0xFFF1F5F9);

  /// Error tint ≈ rgba(239,68,68,0.10)
  static const Color _errorFill = Color(0x1AEF4444);

  static OutcomePresentation from(TripOutcome outcome) {
    switch (outcome) {
      case TripOutcome.completed:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeCompleted,
          fillColor: _successFill,
          textColor: AppColors.successDark,
          dotColor: AppColors.success,
        );
      case TripOutcome.closedByAdmin:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeClosedByHired,
          fillColor: AppColors.infoFillTint,
          textColor: AppColors.infoDark,
          dotColor: AppColors.info,
        );
      case TripOutcome.released:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeReleased,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
        );
      case TripOutcome.missed:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeMissed,
          fillColor: _errorFill,
          textColor: AppColors.errorDark,
          dotColor: AppColors.error,
        );
      case TripOutcome.cancelled:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeCancelled,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
        );
      case TripOutcome.unknown:
        return const OutcomePresentation(
          label: HistoryStrings.outcomeUnknown,
          fillColor: _neutralFill,
          textColor: AppColors.textSecondary,
          dotColor: AppColors.textMuted,
        );
    }
  }
}
