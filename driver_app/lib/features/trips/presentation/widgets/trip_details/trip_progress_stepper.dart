import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:flutter/material.dart';

/// Compact progress strip for ongoing trips.
///
/// Default: Started → Expenses → Completed (3).
/// Vehicle change: Started → Handover → Expenses → Completed (4).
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

    final steps = _ProgressStep.forTrip(trip);
    final completed = trip.status == TripStatus.closed;
    final active = _activeStep(steps, completed);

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
              for (var i = 0; i < steps.length; i++) ...[
                if (i > 0)
                  Expanded(
                    flex: 2,
                    child: _Connector(
                      filled: _isDone(steps[i - 1], active, completed),
                    ),
                  ),
                Expanded(
                  flex: 3,
                  child: _StepNode(
                    label: _labelFor(steps[i]),
                    state: _stateFor(steps[i], active, completed),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  _ProgressStep _activeStep(List<_ProgressStep> steps, bool completed) {
    if (completed) return _ProgressStep.completed;
    if (expensesReady) return _ProgressStep.expenses;
    if (steps.contains(_ProgressStep.handover)) {
      // Handover is captured at start; once ongoing, spend sits on Expenses.
      return _ProgressStep.expenses;
    }
    return _ProgressStep.expenses;
  }

  String _labelFor(_ProgressStep step) {
    return switch (step) {
      _ProgressStep.started => TripsStrings.stepStarted,
      _ProgressStep.handover => TripsStrings.stepHandover,
      _ProgressStep.expenses => expensesReady
          ? '${TripsStrings.stepExpenses} ₹${expensesTotal.toStringAsFixed(0)}'
          : TripsStrings.stepExpenses,
      _ProgressStep.completed => TripsStrings.stepCompleted,
    };
  }

  bool _isDone(_ProgressStep step, _ProgressStep active, bool completed) {
    if (completed) return true;
    return step.sortIndex < active.sortIndex;
  }

  _StepState _stateFor(
    _ProgressStep step,
    _ProgressStep active,
    bool completed,
  ) {
    if (completed) return _StepState.done;
    if (step == _ProgressStep.started) return _StepState.done;
    if (step == _ProgressStep.handover) return _StepState.done;
    if (step == _ProgressStep.expenses) {
      return expensesReady ? _StepState.done : _StepState.active;
    }
    if (step == active) return _StepState.active;
    if (step.sortIndex < active.sortIndex) return _StepState.done;
    return _StepState.idle;
  }
}

/// High-level progress nodes shown on trip details (not every evidence screen).
enum _ProgressStep {
  started(0),
  handover(1),
  expenses(2),
  completed(3);

  const _ProgressStep(this.sortIndex);
  final int sortIndex;

  static List<_ProgressStep> forTrip(Trip trip) {
    if (trip.category == TripCategory.vehicleChange) {
      return const [
        _ProgressStep.started,
        _ProgressStep.handover,
        _ProgressStep.expenses,
        _ProgressStep.completed,
      ];
    }
    return const [
      _ProgressStep.started,
      _ProgressStep.expenses,
      _ProgressStep.completed,
    ];
  }
}

enum _StepState { idle, active, done }

class _Connector extends StatelessWidget {
  const _Connector({required this.filled});

  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 13),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minWidth: 12),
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
                      widthFactor: t.clamp(0.0, 1.0),
                      child: const ColoredBox(color: AppColors.success),
                    ),
                  ),
                ),
              ],
            ),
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

    return Column(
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
    );
  }
}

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
