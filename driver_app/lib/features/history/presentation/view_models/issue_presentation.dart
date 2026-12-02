import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Type/status tints and icons for issue strips and issue cards.
class IssuePresentation {
  const IssuePresentation({
    required this.typeLabel,
    required this.statusLabel,
    required this.tileFill,
    required this.iconColor,
    required this.icon,
    required this.statusFill,
    required this.statusTextColor,
    required this.stripFill,
    required this.stripTitleColor,
    required this.stripIcon,
    required this.responseFill,
    required this.isEmergency,
  });

  final String typeLabel;
  final String statusLabel;
  final Color tileFill;
  final Color iconColor;
  final IconData icon;
  final Color statusFill;
  final Color statusTextColor;
  final Color stripFill;
  final Color stripTitleColor;
  final IconData stripIcon;
  final Color responseFill;
  final bool isEmergency;

  static const Color _concernTile = AppColors.warningBannerFill;
  static const Color _emergencyTile = AppColors.errorFillTint;
  static const Color _otpTile = AppColors.infoFillTint;
  static const Color _acceptedFill = AppColors.successLight;
  static const Color _declinedFill = AppColors.errorFillTint;
  static const Color _neutralFill = AppColors.surfaceAlt;

  static IssuePresentation from({
    required IssueType type,
    required IssueStatus status,
  }) {
    final typeStyle = _typeStyle(type);
    final statusStyle = _statusStyle(status);

    return IssuePresentation(
      typeLabel: typeStyle.label,
      statusLabel: statusStyle.label,
      tileFill: typeStyle.tileFill,
      iconColor: typeStyle.iconColor,
      icon: typeStyle.icon,
      statusFill: statusStyle.fill,
      statusTextColor: statusStyle.text,
      stripFill: statusStyle.fill,
      stripTitleColor: statusStyle.text,
      stripIcon: statusStyle.stripIcon,
      responseFill: statusStyle.fill,
      isEmergency: type == IssueType.emergency,
    );
  }

  static _TypeStyle _typeStyle(IssueType type) {
    switch (type) {
      case IssueType.concern:
        return const _TypeStyle(
          label: HistoryStrings.issueTypeConcern,
          tileFill: _concernTile,
          iconColor: AppColors.warningDark,
          icon: Icons.flag_rounded,
        );
      case IssueType.emergency:
        return const _TypeStyle(
          label: HistoryStrings.issueTypeEmergency,
          tileFill: _emergencyTile,
          iconColor: AppColors.errorDark,
          icon: Icons.warning_amber_rounded,
        );
      case IssueType.otpProblem:
        return const _TypeStyle(
          label: HistoryStrings.issueTypeOtp,
          tileFill: _otpTile,
          iconColor: AppColors.infoDark,
          icon: Icons.vpn_key_rounded,
        );
      case IssueType.unknown:
        return const _TypeStyle(
          label: HistoryStrings.issueTypeUnknown,
          tileFill: _neutralFill,
          iconColor: AppColors.textSecondary,
          icon: Icons.info_outline,
        );
    }
  }

  static _StatusStyle _statusStyle(IssueStatus status) {
    switch (status) {
      case IssueStatus.accepted:
        return const _StatusStyle(
          label: HistoryStrings.concernStatusAccepted,
          fill: _acceptedFill,
          text: AppColors.successDark,
          stripIcon: Icons.check_circle,
        );
      case IssueStatus.declined:
        return const _StatusStyle(
          label: HistoryStrings.concernStatusDeclined,
          fill: _declinedFill,
          text: AppColors.errorDark,
          stripIcon: Icons.cancel,
        );
      case IssueStatus.closedByAdmin:
        return const _StatusStyle(
          label: HistoryStrings.concernStatusClosedByHired,
          fill: AppColors.infoFillTint,
          text: AppColors.infoDark,
          stripIcon: Icons.verified_user,
        );
      case IssueStatus.underReview:
        return const _StatusStyle(
          label: HistoryStrings.concernStatusUnderReview,
          fill: AppColors.warningLight,
          text: AppColors.warningText,
          stripIcon: Icons.hourglass_top_rounded,
        );
      case IssueStatus.unknown:
        return const _StatusStyle(
          label: HistoryStrings.concernStatusUnderReview,
          fill: _neutralFill,
          text: AppColors.textSecondary,
          stripIcon: Icons.info_outline,
        );
    }
  }
}

class _TypeStyle {
  const _TypeStyle({
    required this.label,
    required this.tileFill,
    required this.iconColor,
    required this.icon,
  });

  final String label;
  final Color tileFill;
  final Color iconColor;
  final IconData icon;
}

class _StatusStyle {
  const _StatusStyle({
    required this.label,
    required this.fill,
    required this.text,
    required this.stripIcon,
  });

  final String label;
  final Color fill;
  final Color text;
  final IconData stripIcon;
}
