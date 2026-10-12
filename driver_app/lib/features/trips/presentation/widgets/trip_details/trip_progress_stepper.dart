import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:flutter/material.dart';

/// Horizontal Started → Expenses → Completed stepper for ongoing trips.
class TripProgressStepper extends StatelessWidget {
  const TripProgressStepper({super.key, required this.trip});

  final TripUiModel trip;

  @override
  Widget build(BuildContext context) {
    if (!trip.isOngoing && trip.status != TripUiStatus.closed) {
      return const SizedBox.shrink();
    }

    final expensesDone = trip.expensesReady;
    final pending = trip.status == TripUiStatus.closePending;
    final completed = trip.status == TripUiStatus.closed;
    final expensesLabel = expensesDone
        ? 'Expenses ₹${trip.expensesTotal.toStringAsFixed(0)}'
        : 'Expenses';
    final thirdLabel = pending
        ? 'Pending approval'
        : completed
            ? 'Completed'
            : 'Completed';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: AppColors.infoLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.circle, size: 8, color: AppColors.info),
              const SizedBox(width: AppDimensions.space6),
              Expanded(
                child: Text(
                  'Trip in progress',
                  style: AppTextStyles.bodySmall(
                    color: AppColors.infoText,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              if (trip.startedAtLabel != null)
                Text(
                  'Started ${trip.startedAtLabel}',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.space12),
          Row(
            children: [
              _StepNode(
                label: 'Started',
                state: _StepState.done,
              ),
              Expanded(
                child: Container(
                  height: 2,
                  color: AppColors.success,
                ),
              ),
              _StepNode(
                label: expensesLabel,
                state: expensesDone ? _StepState.done : _StepState.active,
              ),
              Expanded(
                child: Container(
                  height: 2,
                  color: pending
                      ? AppColors.warning
                      : expensesDone
                          ? AppColors.info
                          : AppColors.borderStrong,
                ),
              ),
              _StepNode(
                label: thirdLabel,
                state: completed
                    ? _StepState.done
                    : pending
                        ? _StepState.pending
                        : expensesDone
                            ? _StepState.active
                            : _StepState.idle,
              ),
            ],
          ),
          if (pending) ...[
            const SizedBox(height: AppDimensions.space12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppDimensions.space12),
              decoration: BoxDecoration(
                color: AppColors.warningLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.schedule_rounded,
                    size: 18,
                    color: AppColors.warningText,
                  ),
                  const SizedBox(width: AppDimensions.space8),
                  Expanded(
                    child: Text(
                      'Close request sent to HireD. An admin will review it and close the trip if it is valid.',
                      style: AppTextStyles.bodySmall(
                        color: AppColors.warningText,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

enum _StepState { idle, active, done, pending }

class _StepNode extends StatelessWidget {
  const _StepNode({required this.label, required this.state});

  final String label;
  final _StepState state;

  @override
  Widget build(BuildContext context) {
    final (color, icon) = switch (state) {
      _StepState.done => (AppColors.success, Icons.check),
      _StepState.active => (AppColors.info, null),
      _StepState.pending => (AppColors.warning, null),
      _StepState.idle => (AppColors.borderStrong, null),
    };

    return Column(
      children: [
        Container(
          width: 24,
          height: 24,
          decoration: BoxDecoration(
            color: state == _StepState.done ? color : AppColors.surfaceCard,
            shape: BoxShape.circle,
            border: Border.all(color: color, width: 2),
          ),
          child: icon != null
              ? Icon(icon, size: 14, color: AppColors.onPrimary)
              : Center(
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: color,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
        ),
        const SizedBox(height: AppDimensions.space4),
        SizedBox(
          width: 72,
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.caption(
              color: color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
