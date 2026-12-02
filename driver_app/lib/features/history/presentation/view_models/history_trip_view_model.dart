import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/content/history_date_format.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/issue_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/outcome_presentation.dart';
import 'package:material_ui/material_ui.dart';

enum PayoutFooterKind { credited, none, decidedByAdmin }

/// Display model for a History list card.
class HistoryTripViewModel {
  const HistoryTripViewModel({
    required this.id,
    required this.tripCodeLabel,
    required this.scheduleLabel,
    required this.pickup,
    required this.destination,
    required this.companyName,
    required this.outcome,
    required this.semanticLabel,
    required this.payoutKind,
    required this.payoutText,
    required this.payoutTextColor,
    required this.payoutIcon,
    required this.payoutIconColor,
    this.issueStrip,
  });

  final String id;
  final String tripCodeLabel;
  final String scheduleLabel;
  final String pickup;
  final String destination;
  final String companyName;
  final OutcomePresentation outcome;
  final String semanticLabel;
  final PayoutFooterKind payoutKind;
  final String payoutText;
  final Color payoutTextColor;
  final IconData payoutIcon;
  final Color payoutIconColor;
  final IssueStripViewData? issueStrip;

  factory HistoryTripViewModel.fromEntity(HistoryTrip trip) {
    final outcome = OutcomePresentation.from(trip.outcome);
    final schedule = HistoryDateFormat.scheduleWithCompany(
      trip.scheduledAt,
      trip.companyName,
    );
    final payout = _payout(trip);
    final issue = trip.issue == null
        ? null
        : IssueStripViewData.fromSummary(trip.issue!);

    final semanticParts = <String>[
      'Trip ${trip.tripCode}',
      outcome.label,
      HistoryDateFormat.weekdayDayMonthYear(trip.scheduledAt),
      '${trip.pickup} to ${trip.destination}',
      payout.semantic,
    ];
    if (issue != null) {
      semanticParts.add('${issue.typeLabel} ${issue.statusLabel}'.toLowerCase());
    }

    return HistoryTripViewModel(
      id: trip.id,
      tripCodeLabel: HistoryStrings.tripCodeLabel(trip.tripCode),
      scheduleLabel: schedule,
      pickup: trip.pickup,
      destination: trip.destination,
      companyName: trip.companyName,
      outcome: outcome,
      semanticLabel: semanticParts.join(', '),
      payoutKind: payout.kind,
      payoutText: payout.text,
      payoutTextColor: payout.textColor,
      payoutIcon: payout.icon,
      payoutIconColor: payout.iconColor,
      issueStrip: issue,
    );
  }

  static _PayoutResolved _payout(HistoryTrip trip) {
    final payout = trip.payout;
    final status = payout?.status ?? PayoutStatus.none;

    switch (status) {
      case PayoutStatus.credited:
        final amount = HistoryDateFormat.formatRupees(payout?.amountRupees ?? 0);
        return _PayoutResolved(
          kind: PayoutFooterKind.credited,
          text: HistoryStrings.payoutCredited(amount),
          textColor: AppColors.successDark,
          icon: Icons.check_circle,
          iconColor: AppColors.success,
          semantic: 'payout ${payout?.amountRupees ?? 0} rupees',
        );
      case PayoutStatus.decidedByAdmin:
        return const _PayoutResolved(
          kind: PayoutFooterKind.decidedByAdmin,
          text: HistoryStrings.payoutDecidedByHired,
          textColor: AppColors.textSecondary,
          icon: Icons.access_time,
          iconColor: AppColors.textSecondary,
          semantic: 'payout decided by HireD',
        );
      case PayoutStatus.none:
        final text = trip.outcome == TripOutcome.released
            ? HistoryStrings.payoutNoneReleased
            : HistoryStrings.payoutNone;
        return _PayoutResolved(
          kind: PayoutFooterKind.none,
          text: text,
          textColor: AppColors.textSecondary,
          icon: Icons.info_outline,
          iconColor: AppColors.textMuted,
          semantic: 'no payout',
        );
    }
  }
}

class IssueStripViewData {
  const IssueStripViewData({
    required this.typeLabel,
    required this.statusLabel,
    required this.titleLine,
    required this.fillColor,
    required this.titleColor,
    required this.icon,
    required this.iconColor,
    this.note,
  });

  final String typeLabel;
  final String statusLabel;
  final String titleLine;
  final Color fillColor;
  final Color titleColor;
  final IconData icon;
  final Color iconColor;
  final String? note;

  factory IssueStripViewData.fromSummary(TripIssueSummary issue) {
    final presentation = IssuePresentation.from(
      type: issue.type,
      status: issue.status,
    );
    final note = issue.adminNote?.trim();
    return IssueStripViewData(
      typeLabel: presentation.typeLabel,
      statusLabel: presentation.statusLabel,
      titleLine: '${presentation.typeLabel} · ${presentation.statusLabel}',
      fillColor: presentation.stripFill,
      titleColor: presentation.stripTitleColor,
      icon: presentation.stripIcon,
      iconColor: presentation.stripTitleColor,
      note: (note == null || note.isEmpty) ? null : note,
    );
  }
}

class _PayoutResolved {
  const _PayoutResolved({
    required this.kind,
    required this.text,
    required this.textColor,
    required this.icon,
    required this.iconColor,
    required this.semantic,
  });

  final PayoutFooterKind kind;
  final String text;
  final Color textColor;
  final IconData icon;
  final Color iconColor;
  final String semantic;
}
