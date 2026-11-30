import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/view_models/issue_card_data.dart';
import 'package:material_ui/material_ui.dart';

class IssueTimeline extends StatelessWidget {
  const IssueTimeline({
    super.key,
    required this.steps,
  });

  final List<IssueTimelineStepData> steps;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < steps.length; i++)
          _TimelineRow(
            step: steps[i],
            index: i,
            total: steps.length,
            showConnector: i < steps.length - 1,
            connectorColor: _connectorColor(steps[i]),
          ),
      ],
    );
  }

  Color _connectorColor(IssueTimelineStepData step) {
    switch (step.style) {
      case IssueTimelineStepStyle.done:
        return AppColors.success;
      case IssueTimelineStepStyle.failed:
        return AppColors.error;
      case IssueTimelineStepStyle.info:
        return AppColors.infoDark;
      case IssueTimelineStepStyle.pending:
        return AppColors.borderDefault;
    }
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.step,
    required this.index,
    required this.total,
    required this.showConnector,
    required this.connectorColor,
  });

  final IssueTimelineStepData step;
  final int index;
  final int total;
  final bool showConnector;
  final Color connectorColor;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label:
          'Step ${index + 1} of $total, ${step.title}, ${step.timestampLabel}, ${_styleLabel(step.style)}',
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 24,
              child: Column(
                children: [
                  _StepCircle(style: step.style),
                  if (showConnector)
                    Expanded(
                      child: Container(
                        width: 2,
                        margin: const EdgeInsets.symmetric(vertical: 2),
                        color: connectorColor,
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(
                  bottom: showConnector ? AppDimensions.space16 : 0,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      step.title,
                      style: AppTextStyles.bodySmall(
                        color: step.style == IssueTimelineStepStyle.pending
                            ? AppColors.textMuted
                            : AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (step.timestampLabel.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        step.timestampLabel,
                        style: AppTextStyles.caption(
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _styleLabel(IssueTimelineStepStyle style) {
    switch (style) {
      case IssueTimelineStepStyle.done:
        return 'done';
      case IssueTimelineStepStyle.failed:
        return 'failed';
      case IssueTimelineStepStyle.info:
        return 'info';
      case IssueTimelineStepStyle.pending:
        return 'pending';
    }
  }
}

class _StepCircle extends StatelessWidget {
  const _StepCircle({required this.style});

  final IssueTimelineStepStyle style;

  @override
  Widget build(BuildContext context) {
    switch (style) {
      case IssueTimelineStepStyle.pending:
        return Container(
          width: 24,
          height: 24,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: AppColors.borderDefault, width: 2),
            color: AppColors.surfaceCard,
          ),
        );
      case IssueTimelineStepStyle.done:
        return const _FilledCircle(
          color: AppColors.success,
          icon: Icons.check,
        );
      case IssueTimelineStepStyle.failed:
        return const _FilledCircle(
          color: AppColors.error,
          icon: Icons.close,
        );
      case IssueTimelineStepStyle.info:
        return const _FilledCircle(
          color: AppColors.infoDark,
          icon: Icons.verified_user,
        );
    }
  }
}

class _FilledCircle extends StatelessWidget {
  const _FilledCircle({
    required this.color,
    required this.icon,
  });

  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 24,
      height: 24,
      decoration: BoxDecoration(
        color: color,
        shape: BoxShape.circle,
      ),
      child: Icon(icon, size: 14, color: AppColors.onPrimary),
    );
  }
}
