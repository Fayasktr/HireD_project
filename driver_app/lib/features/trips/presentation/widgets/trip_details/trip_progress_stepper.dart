import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:flutter/material.dart';

/// Started → Expenses → Completed stepper for ongoing trips.
///
/// Connectors fill and check marks pop in as steps complete, so logging an
/// expense visibly moves the trip forward.
class TripProgressStepper extends StatelessWidget {
  const TripProgressStepper({
    super.key,
    required this.trip,
    required this.expensesReady,
    required this.expensesTotal,
    this.startedAtLabel,
  });

  final Trip trip;
  final bool expensesReady;
  final double expensesTotal;
  final String? startedAtLabel;

  @override
  Widget build(BuildContext context) {
    if (!trip.isOngoing && trip.status != TripStatus.closed) {
      return const SizedBox.shrink();
    }

    final expensesDone = expensesReady;
    final completed = trip.status == TripStatus.closed;
    final expensesLabel = expensesDone
        ? '${TripsStrings.stepExpenses} ₹${expensesTotal.toStringAsFixed(0)}'
        : TripsStrings.stepExpenses;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.infoLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.infoBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const _LiveDot(),
              const SizedBox(width: AppDimensions.space8),
              Expanded(
                child: Text(
                  TripsStrings.tripInProgress,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.infoText,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (startedAtLabel != null)
                Text(
                  '${TripsStrings.startedPrefix} $startedAtLabel',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _StepNode(
                label: TripsStrings.stepStarted,
                state: _StepState.done,
              ),
              const Expanded(child: _Connector(filled: true)),
              _StepNode(
                label: expensesLabel,
                state: expensesDone ? _StepState.done : _StepState.active,
              ),
              Expanded(child: _Connector(filled: expensesDone)),
              _StepNode(
                label: TripsStrings.stepCompleted,
                state: completed
                    ? _StepState.done
                    : expensesDone
                    ? _StepState.active
                    : _StepState.idle,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

enum _StepState { idle, active, done }

/// Connector line that animates from empty to filled.
class _Connector extends StatelessWidget {
  const _Connector({required this.filled});

  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Padding(
      // Align with the vertical centre of the 28px node.
      padding: const EdgeInsets.only(top: 13),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(2),
        child: SizedBox(
          height: 3,
          child: Stack(
            children: [
              const Positioned.fill(
                child: ColoredBox(color: AppColors.infoBorder),
              ),
              Positioned.fill(
                child: TweenAnimationBuilder<double>(
                  tween: Tween<double>(end: filled ? 1 : 0),
                  duration: TripMotion.slow,
                  curve: TripMotion.enter,
                  builder: (context, t, _) => FractionallySizedBox(
                    alignment: Alignment.centerLeft,
                    widthFactor: t,
                    child: const ColoredBox(color: AppColors.success),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StepNode extends StatelessWidget {
  const _StepNode({required this.label, required this.state});

  final String label;
  final _StepState state;

  @override
  Widget build(BuildContext context) {
    final color = switch (state) {
      _StepState.done => AppColors.success,
      _StepState.active => AppColors.info,
      _StepState.idle => AppColors.borderStrong,
    };
    final done = state == _StepState.done;

    return SizedBox(
      width: 76,
      child: Column(
        children: [
          AnimatedContainer(
            duration: TripMotion.base,
            curve: TripMotion.enter,
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: done ? color : AppColors.surfaceCard,
              shape: BoxShape.circle,
              border: Border.all(color: color, width: 2),
              boxShadow: state == _StepState.active
                  ? [
                      BoxShadow(
                        color: AppColors.info.withValues(alpha: 0.25),
                        blurRadius: 8,
                        spreadRadius: 2,
                      ),
                    ]
                  : null,
            ),
            child: AnimatedSwitcher(
              duration: TripMotion.base,
              switchInCurve: TripMotion.emphasized,
              transitionBuilder: (child, animation) =>
                  ScaleTransition(scale: animation, child: child),
              child: done
                  ? const Icon(
                      Icons.check_rounded,
                      key: ValueKey('check'),
                      size: 16,
                      color: AppColors.onPrimary,
                    )
                  : Center(
                      key: const ValueKey('dot'),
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
          ),
          const SizedBox(height: AppDimensions.space6),
          AnimatedDefaultTextStyle(
            duration: TripMotion.base,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.caption(
              color: state == _StepState.idle
                  ? AppColors.textMuted
                  : AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
            child: Text(label),
          ),
        ],
      ),
    );
  }
}

/// Soft pulsing dot signalling a live trip.
class _LiveDot extends StatefulWidget {
  const _LiveDot();

  @override
  State<_LiveDot> createState() => _LiveDotState();
}

class _LiveDotState extends State<_LiveDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 14,
      height: 14,
      child: Stack(
        alignment: Alignment.center,
        children: [
          FadeTransition(
            opacity: Tween<double>(begin: 0.5, end: 0).animate(_controller),
            child: ScaleTransition(
              scale: Tween<double>(begin: 0.6, end: 1.4).animate(_controller),
              child: Container(
                width: 14,
                height: 14,
                decoration: const BoxDecoration(
                  color: AppColors.info,
                  shape: BoxShape.circle,
                ),
              ),
            ),
          ),
          Container(
            width: 8,
            height: 8,
            decoration: const BoxDecoration(
              color: AppColors.info,
              shape: BoxShape.circle,
            ),
          ),
        ],
      ),
    );
  }
}
