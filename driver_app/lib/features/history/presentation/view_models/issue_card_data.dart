import 'package:material_ui/material_ui.dart';

/// Plain presentation data for [IssueCard] / [IssueTimeline].
///
/// No Trip History domain imports — portable to Trip Management later.
class IssueCardData {
  const IssueCardData({
    required this.typeLabel,
    required this.statusLabel,
    required this.tileFill,
    required this.iconColor,
    required this.icon,
    required this.statusFill,
    required this.statusTextColor,
    required this.reason,
    required this.message,
    required this.showResponse,
    required this.responseText,
    required this.responseFill,
    required this.responseOverlineColor,
    required this.isEmergency,
    required this.timeline,
    required this.nextStepNote,
  });

  final String typeLabel;
  final String statusLabel;
  final Color tileFill;
  final Color iconColor;
  final IconData icon;
  final Color statusFill;
  final Color statusTextColor;
  final String reason;
  final String message;
  final bool showResponse;
  final String responseText;
  final Color responseFill;
  final Color responseOverlineColor;
  final bool isEmergency;
  final List<IssueTimelineStepData> timeline;
  final String nextStepNote;
}

enum IssueTimelineStepStyle {
  done,
  failed,
  info,
  pending,
}

class IssueTimelineStepData {
  const IssueTimelineStepData({
    required this.title,
    required this.timestampLabel,
    required this.style,
  });

  final String title;
  final String timestampLabel;
  final IssueTimelineStepStyle style;
}
