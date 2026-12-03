import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/issue_detail.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/content/history_date_format.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/issue_card_data.dart';
import 'package:driver_app/features/history/presentation/view_models/issue_presentation.dart';
import 'package:driver_app/features/history/presentation/view_models/outcome_presentation.dart';
import 'package:material_ui/material_ui.dart';

enum RouteTimeMode { closed, scheduled }

enum PayoutCardKind { credited, decidedByAdmin, none }

enum ClosureNoteKind { closedByAdmin, released, missed, cancelled }

/// Decides which details cards show and all display texts.
class TripDetailsViewModel {
  const TripDetailsViewModel({
    required this.id,
    required this.header,
    required this.showIssueCard,
    required this.showClosureNote,
    required this.showExpenses,
    required this.showPayout,
    required this.routeMode,
    required this.route,
    required this.payout,
    this.issue,
    this.closureNote,
    this.expenses,
  });

  final String id;
  final TripHeaderViewData header;
  final bool showIssueCard;
  final bool showClosureNote;
  final bool showExpenses;
  final bool showPayout;
  final RouteTimeMode routeMode;
  final RouteTimeViewData route;
  final PayoutCardViewData payout;
  final IssueCardData? issue;
  final ClosureNoteViewData? closureNote;
  final ExpensesCardViewData? expenses;

  /// Immediate header from a list summary while details load.
  factory TripDetailsViewModel.fromListSummary(HistoryTrip summary) {
    final outcome = OutcomePresentation.from(summary.outcome);
    return TripDetailsViewModel(
      id: summary.id,
      header: TripHeaderViewData(
        tripCodeLabel: HistoryStrings.tripCodeLabel(summary.tripCode),
        scheduleLabel: HistoryDateFormat.scheduleWithCompany(
          summary.scheduledAt,
          summary.companyName,
        ),
        outcome: outcome,
        semanticLabel:
            'Trip ${summary.tripCode}, ${outcome.label}, ${HistoryDateFormat.weekdayDayMonthYear(summary.scheduledAt)}, ${summary.companyName}',
      ),
      showIssueCard: false,
      showClosureNote: false,
      showExpenses: false,
      showPayout: false,
      routeMode: RouteTimeMode.scheduled,
      route: RouteTimeViewData.empty(),
      payout: PayoutCardViewData.none(),
    );
  }

  factory TripDetailsViewModel.fromDetails(HistoryTripDetails details) {
    final outcome = details.outcome;
    final hasIssue = details.issue != null;
    final showIssue = hasIssue &&
        outcome != TripOutcome.missed &&
        outcome != TripOutcome.cancelled;
    final showClosure = !showIssue &&
        (outcome == TripOutcome.closedByAdmin ||
            outcome == TripOutcome.released ||
            outcome == TripOutcome.missed ||
            outcome == TripOutcome.cancelled);
    final started = details.startedAt != null;
    final closedMode = outcome == TripOutcome.completed ||
        outcome == TripOutcome.closedByAdmin;

    return TripDetailsViewModel(
      id: details.id,
      header: TripHeaderViewData(
        tripCodeLabel: HistoryStrings.tripCodeLabel(details.tripCode),
        scheduleLabel: HistoryDateFormat.scheduleWithCompany(
          details.scheduledAt,
          details.companyName,
        ),
        outcome: OutcomePresentation.from(outcome),
        semanticLabel:
            'Trip ${details.tripCode}, ${OutcomePresentation.from(outcome).label}, ${HistoryDateFormat.weekdayDayMonthYear(details.scheduledAt)}, ${details.companyName}',
      ),
      showIssueCard: showIssue,
      showClosureNote: showClosure,
      showExpenses: started,
      showPayout: true,
      routeMode: closedMode ? RouteTimeMode.closed : RouteTimeMode.scheduled,
      route: RouteTimeViewData.fromDetails(details, closedMode: closedMode),
      payout: PayoutCardViewData.fromDetails(details),
      issue: showIssue ? _issueCard(details) : null,
      closureNote: showClosure ? ClosureNoteViewData.fromDetails(details) : null,
      expenses: started ? ExpensesCardViewData.fromDetails(details) : null,
    );
  }
}

class TripHeaderViewData {
  const TripHeaderViewData({
    required this.tripCodeLabel,
    required this.scheduleLabel,
    required this.outcome,
    required this.semanticLabel,
  });

  final String tripCodeLabel;
  final String scheduleLabel;
  final OutcomePresentation outcome;
  final String semanticLabel;
}

class RouteTimeViewData {
  const RouteTimeViewData({
    required this.pickupAddress,
    required this.dropAddress,
    required this.pickupTimeLine,
    required this.showDropTimeLine,
    this.dropTimeLine,
    this.distanceLabel,
    this.durationLabel,
    this.closeChip,
  });

  final String pickupAddress;
  final String dropAddress;
  final String pickupTimeLine;
  final bool showDropTimeLine;
  final String? dropTimeLine;
  final String? distanceLabel;
  final String? durationLabel;
  final CloseChipViewData? closeChip;

  factory RouteTimeViewData.empty() {
    return const RouteTimeViewData(
      pickupAddress: '',
      dropAddress: '',
      pickupTimeLine: '',
      showDropTimeLine: false,
    );
  }

  factory RouteTimeViewData.fromDetails(
    HistoryTripDetails details, {
    required bool closedMode,
  }) {
    final distance = details.distanceKm == null
        ? null
        : HistoryStrings.distanceChip(_formatKm(details.distanceKm!));

    if (!closedMode) {
      return RouteTimeViewData(
        pickupAddress: details.pickup,
        dropAddress: details.destination,
        pickupTimeLine: HistoryStrings.scheduledAt(
          HistoryDateFormat.weekdayDayMonthTime(details.scheduledAt),
        ),
        showDropTimeLine: false,
        distanceLabel: distance,
      );
    }

    final started = details.startedAt;
    final durationLabel = started == null
        ? null
        : HistoryStrings.durationChip(
            '${details.endedAt.difference(started).inMinutes}',
          );

    CloseChipViewData? chip;
    switch (details.closedBy) {
      case ClosedBy.driver:
        chip = const CloseChipViewData(
          label: HistoryStrings.closedWithOtp,
          fill: AppColors.successLight,
          textColor: AppColors.successDark,
          icon: Icons.check,
        );
      case ClosedBy.admin:
        chip = const CloseChipViewData(
          label: HistoryStrings.closedByHiredAdmin,
          fill: AppColors.infoFillTint,
          textColor: AppColors.infoDark,
          icon: Icons.verified_user,
        );
      case ClosedBy.none:
        chip = null;
    }

    return RouteTimeViewData(
      pickupAddress: details.pickup,
      dropAddress: details.destination,
      pickupTimeLine: started == null
          ? HistoryStrings.scheduledAt(
              HistoryDateFormat.weekdayDayMonthTime(details.scheduledAt),
            )
          : HistoryStrings.startedAt(HistoryDateFormat.time12h(started)),
      showDropTimeLine: true,
      dropTimeLine: HistoryStrings.closedAt(
        HistoryDateFormat.time12h(details.endedAt),
      ),
      distanceLabel: distance,
      durationLabel: durationLabel,
      closeChip: chip,
    );
  }

  static String _formatKm(double km) {
    if (km == km.roundToDouble()) return '${km.toInt()}';
    return km.toStringAsFixed(1);
  }
}

class CloseChipViewData {
  const CloseChipViewData({
    required this.label,
    required this.fill,
    required this.textColor,
    required this.icon,
  });

  final String label;
  final Color fill;
  final Color textColor;
  final IconData icon;
}

class ClosureNoteViewData {
  const ClosureNoteViewData({
    required this.kind,
    required this.title,
    required this.body,
    required this.caption,
    required this.fill,
    required this.borderColor,
    required this.icon,
  });

  final ClosureNoteKind kind;
  final String title;
  final String body;
  final String caption;
  final Color fill;
  final Color borderColor;
  final IconData icon;

  static const Color _neutralFill = AppColors.surfaceAlt;
  static const Color _errorFill = AppColors.errorFillTint;

  factory ClosureNoteViewData.fromDetails(HistoryTripDetails details) {
    final noteAt = details.closureNote?.at ?? details.endedAt;
    final apiText = details.closureNote?.text.trim();

    switch (details.outcome) {
      case TripOutcome.closedByAdmin:
        return ClosureNoteViewData(
          kind: ClosureNoteKind.closedByAdmin,
          title: HistoryStrings.closureTitleClosedByHired,
          body: (apiText == null || apiText.isEmpty)
              ? HistoryStrings.closureDefaultClosedByHired
              : apiText,
          caption: HistoryDateFormat.updatedCaption(noteAt),
          fill: AppColors.infoFillTint,
          borderColor: AppColors.infoBorder,
          icon: Icons.verified_user,
        );
      case TripOutcome.released:
        return ClosureNoteViewData(
          kind: ClosureNoteKind.released,
          title: HistoryStrings.closureTitleReleased,
          body: (apiText == null || apiText.isEmpty)
              ? HistoryStrings.closureDefaultReleased
              : apiText,
          caption: HistoryDateFormat.updatedCaption(noteAt),
          fill: _neutralFill,
          borderColor: AppColors.borderStrong,
          icon: Icons.info_outline,
        );
      case TripOutcome.missed:
        return ClosureNoteViewData(
          kind: ClosureNoteKind.missed,
          title: HistoryStrings.closureTitleMissed,
          body: (apiText == null || apiText.isEmpty)
              ? HistoryStrings.closureDefaultMissed
              : apiText,
          caption: HistoryDateFormat.updatedCaption(noteAt),
          fill: _errorFill,
          borderColor: AppColors.errorBorder,
          icon: Icons.warning_amber_rounded,
        );
      case TripOutcome.cancelled:
      case TripOutcome.completed:
      case TripOutcome.unknown:
        return ClosureNoteViewData(
          kind: ClosureNoteKind.cancelled,
          title: HistoryStrings.closureTitleCancelled,
          body: (apiText == null || apiText.isEmpty)
              ? HistoryStrings.closureDefaultCancelled
              : apiText,
          caption: HistoryDateFormat.updatedCaption(noteAt),
          fill: _neutralFill,
          borderColor: AppColors.borderStrong,
          icon: Icons.info_outline,
        );
    }
  }
}

class ExpenseRowViewData {
  const ExpenseRowViewData({
    required this.id,
    required this.name,
    required this.amountLabel,
    required this.icon,
    this.description,
    this.receiptUrl,
  });

  final String id;
  final String name;
  final String amountLabel;
  final IconData icon;
  final String? description;
  final String? receiptUrl;
}

class ExpensesCardViewData {
  const ExpensesCardViewData({
    required this.totalLabel,
    required this.isEmpty,
    required this.rows,
  });

  final String totalLabel;
  final bool isEmpty;
  final List<ExpenseRowViewData> rows;

  factory ExpensesCardViewData.fromDetails(HistoryTripDetails details) {
    final rows = details.expenses
        .map(
          (e) => ExpenseRowViewData(
            id: e.id,
            name: _expenseName(e.type),
            amountLabel: HistoryDateFormat.formatRupees(e.amountRupees),
            icon: _expenseIcon(e.type),
            description: e.description,
            receiptUrl: e.receiptUrl,
          ),
        )
        .toList(growable: false);

    return ExpensesCardViewData(
      totalLabel: HistoryDateFormat.formatRupees(details.totalExpensesRupees),
      isEmpty: rows.isEmpty,
      rows: rows,
    );
  }

  static String _expenseName(ExpenseType type) {
    switch (type) {
      case ExpenseType.fuel:
        return HistoryStrings.expenseFuel;
      case ExpenseType.toll:
        return HistoryStrings.expenseToll;
      case ExpenseType.parking:
        return HistoryStrings.expenseParking;
      case ExpenseType.food:
        return HistoryStrings.expenseFood;
      case ExpenseType.accommodation:
        return HistoryStrings.expenseAccommodation;
      case ExpenseType.other:
        return HistoryStrings.expenseOther;
    }
  }

  static IconData _expenseIcon(ExpenseType type) {
    switch (type) {
      case ExpenseType.fuel:
        return Icons.local_gas_station;
      case ExpenseType.toll:
        return Icons.toll;
      case ExpenseType.parking:
        return Icons.local_parking;
      case ExpenseType.food:
        return Icons.restaurant;
      case ExpenseType.accommodation:
        return Icons.hotel;
      case ExpenseType.other:
        return Icons.receipt_long;
    }
  }
}

class PayoutCardViewData {
  const PayoutCardViewData({
    required this.kind,
    required this.badgeLabel,
    required this.badgeFill,
    required this.badgeTextColor,
    required this.showBorder,
    required this.fill,
    this.payoutAmountLabel,
    this.caption,
    this.body,
    this.noneReason,
  });

  final PayoutCardKind kind;
  final String badgeLabel;
  final Color badgeFill;
  final Color badgeTextColor;
  final bool showBorder;
  final Color fill;
  final String? payoutAmountLabel;
  final String? caption;
  final String? body;
  final String? noneReason;

  factory PayoutCardViewData.none({String? reason}) {
    return PayoutCardViewData(
      kind: PayoutCardKind.none,
      badgeLabel: '',
      badgeFill: Colors.transparent,
      badgeTextColor: AppColors.textSecondary,
      showBorder: false,
      fill: AppColors.surfaceAlt,
      body: HistoryStrings.payoutNoneBody,
      noneReason: reason,
    );
  }

  factory PayoutCardViewData.fromDetails(HistoryTripDetails details) {
    final payout = details.payout;
    final status = payout?.status ?? PayoutStatus.none;

    switch (status) {
      case PayoutStatus.credited:
        return PayoutCardViewData(
          kind: PayoutCardKind.credited,
          badgeLabel: HistoryStrings.payoutBadgeCredited,
          badgeFill: AppColors.successLight,
          badgeTextColor: AppColors.successDark,
          showBorder: true,
          fill: AppColors.surfaceCard,
          payoutAmountLabel:
              HistoryDateFormat.formatRupees(payout?.amountRupees ?? 0),
          caption: payout?.creditedAt == null
              ? null
              : HistoryStrings.payoutCreditedCaption(
                  HistoryDateFormat.dayMonthTime(payout!.creditedAt!),
                ),
        );
      case PayoutStatus.decidedByAdmin:
        final hasAmount =
            payout != null && payout.amountRupees > 0;
        return PayoutCardViewData(
          kind: PayoutCardKind.decidedByAdmin,
          badgeLabel: HistoryStrings.payoutBadgeDecided,
          badgeFill: AppColors.infoFillTint,
          badgeTextColor: AppColors.infoDark,
          showBorder: true,
          fill: AppColors.surfaceCard,
          body: HistoryStrings.payoutDecidedBody,
          payoutAmountLabel: hasAmount
              ? HistoryDateFormat.formatRupees(payout.amountRupees)
              : null,
        );
      case PayoutStatus.none:
        return PayoutCardViewData.none(
          reason: details.outcome == TripOutcome.released
              ? HistoryStrings.payoutNoneReleasedReason
              : null,
        );
    }
  }
}

IssueCardData _issueCard(HistoryTripDetails details) {
  final issue = details.issue!;
  final presentation = IssuePresentation.from(
    type: issue.type,
    status: issue.status,
  );
  final unresolved = issue.status == IssueStatus.underReview ||
      issue.status == IssueStatus.unknown;
  final step3 = _step3(details, issue);

  final timeline = <IssueTimelineStepData>[
    IssueTimelineStepData(
      title: HistoryStrings.timelineSent,
      timestampLabel: HistoryDateFormat.dayMonthTime(issue.sentAt),
      style: IssueTimelineStepStyle.done,
    ),
    IssueTimelineStepData(
      title: HistoryStrings.timelineReviewed,
      timestampLabel: issue.reviewedAt == null
          ? ''
          : HistoryDateFormat.dayMonthTime(issue.reviewedAt!),
      style: unresolved
          ? IssueTimelineStepStyle.pending
          : IssueTimelineStepStyle.done,
    ),
    IssueTimelineStepData(
      title: step3.label,
      timestampLabel: issue.reviewedAt == null
          ? ''
          : HistoryDateFormat.dayMonthTime(issue.reviewedAt!),
      style: unresolved ? IssueTimelineStepStyle.pending : step3.style,
    ),
  ];

  final response = issue.adminResponse?.trim();
  final showResponse =
      !unresolved && response != null && response.isNotEmpty;

  return IssueCardData(
    typeLabel: presentation.typeLabel,
    statusLabel: unresolved
        ? HistoryStrings.concernStatusUnderReview
        : presentation.statusLabel,
    tileFill: presentation.tileFill,
    iconColor: presentation.iconColor,
    icon: presentation.icon,
    statusFill: unresolved
        ? AppColors.warningLight
        : presentation.statusFill,
    statusTextColor: unresolved
        ? AppColors.warningText
        : presentation.statusTextColor,
    reason: issue.reason,
    message: issue.message,
    showResponse: showResponse,
    responseText: response ?? '',
    responseFill: presentation.responseFill,
    responseOverlineColor: presentation.statusTextColor,
    isEmergency: presentation.isEmergency,
    timeline: timeline,
    nextStepNote: step3.nextStep,
  );
}

class _Step3 {
  const _Step3({
    required this.label,
    required this.style,
    required this.nextStep,
  });

  final String label;
  final IssueTimelineStepStyle style;
  final String nextStep;
}

_Step3 _step3(HistoryTripDetails details, IssueDetail issue) {
  switch (issue.type) {
    case IssueType.concern:
      if (issue.status == IssueStatus.declined) {
        return const _Step3(
          label: HistoryStrings.timelineConcernDeclined,
          style: IssueTimelineStepStyle.failed,
          nextStep: HistoryStrings.nextStepConcernDeclined,
        );
      }
      if (issue.status == IssueStatus.accepted) {
        return const _Step3(
          label: HistoryStrings.timelineConcernReleased,
          style: IssueTimelineStepStyle.done,
          nextStep: HistoryStrings.nextStepConcernAccepted,
        );
      }
    case IssueType.emergency:
      if (issue.status == IssueStatus.declined) {
        return const _Step3(
          label: HistoryStrings.timelineEmergencyDeclined,
          style: IssueTimelineStepStyle.failed,
          nextStep: HistoryStrings.nextStepEmergencyDeclined,
        );
      }
      if (issue.status == IssueStatus.accepted) {
        if (details.startedAt != null) {
          return const _Step3(
            label: HistoryStrings.timelineEmergencyClosed,
            style: IssueTimelineStepStyle.info,
            nextStep: HistoryStrings.nextStepEmergencyAcceptedMidTrip,
          );
        }
        return const _Step3(
          label: HistoryStrings.timelineConcernReleased,
          style: IssueTimelineStepStyle.done,
          nextStep: HistoryStrings.nextStepEmergencyAcceptedBeforeStart,
        );
      }
    case IssueType.otpProblem:
      if (issue.status == IssueStatus.declined) {
        return const _Step3(
          label: HistoryStrings.timelineOtpDeclined,
          style: IssueTimelineStepStyle.failed,
          nextStep: HistoryStrings.nextStepOtpDeclined,
        );
      }
      if (issue.status == IssueStatus.closedByAdmin ||
          issue.status == IssueStatus.accepted) {
        return const _Step3(
          label: HistoryStrings.timelineOtpClosed,
          style: IssueTimelineStepStyle.info,
          nextStep: HistoryStrings.nextStepOtpClosed,
        );
      }
    case IssueType.unknown:
      break;
  }

  return const _Step3(
    label: HistoryStrings.timelineGenericResolved,
    style: IssueTimelineStepStyle.done,
    nextStep: HistoryStrings.nextStepGeneric,
  );
}
