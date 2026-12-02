import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_action_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

/// Status-driven action bar for trip details.
///
/// Swaps (with a short size/fade transition) between start, locked-start,
/// and the ongoing add-expense / close actions.
class TripDetailsBottomBar extends StatelessWidget {
  const TripDetailsBottomBar({
    super.key,
    required this.trip,
    required this.canCloseTrip,
    required this.expensesReady,
    required this.expensesTotal,
    this.hasCloseSelfie = false,
    this.hasClosureEvidence = false,
    this.closureProgress,
    this.onStartTrip,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final Trip trip;
  final bool canCloseTrip;
  final bool expensesReady;
  final double expensesTotal;
  final bool hasCloseSelfie;
  final bool hasClosureEvidence;
  final ClosureProgress? closureProgress;
  final VoidCallback? onStartTrip;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  ClosureProgress? get _effectiveProgress =>
      closureProgress ?? trip.closureProgress;

  /// Identity of the visible variant — drives the animated swap.
  String get _variantKey {
    if (trip.isVehicleChangeExchange) {
      final action = const TripNextActionResolver().resolve(
        trip,
        expensesReady: expensesReady,
      );
      return 'vc-${action.kind.name}-${action.legIndex}-$hasCloseSelfie-$hasClosureEvidence';
    }
    if (trip.status == TripStatus.assigned) {
      return trip.startLocked ? 'locked' : 'start';
    }
    return '${trip.status.name}-$hasCloseSelfie-$hasClosureEvidence-$expensesReady-${_effectiveProgress?.nextStep.name}';
  }

  Widget? _buildActions() {
    if (trip.isVehicleChangeExchange) {
      return _buildVehicleChangeActions();
    }

    if (trip.status == TripStatus.assigned && !trip.startLocked) {
      return TripPressScale(
        child: AppButton(
          label: TripsStrings.startTrip,
          onPressed: onStartTrip == null
              ? null
              : () {
                  TripMotion.confirm();
                  onStartTrip!();
                },
        ),
      );
    }
    if (trip.status == TripStatus.assigned && trip.startLocked) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          _InfoOnlyBar(
            icon: Icons.lock_clock_rounded,
            message:
                '${TripsStrings.startUnlockHintPrefix}${trip.scheduledLabel}',
            color: AppColors.textSecondary,
            background: AppColors.surfaceAlt,
            border: AppColors.borderDefault,
          ),
        ],
      );
    }
    if (trip.status == TripStatus.ongoing) {
      return _OngoingActions(
        expensesReady: expensesReady,
        expensesTotal: expensesTotal,
        onAddExpense: onAddExpense,
        onCloseTrip: onCloseTrip,
        closeEnabled: canCloseTrip,
        hasCloseSelfie: hasCloseSelfie,
        hasClosureEvidence: hasClosureEvidence,
        closureProgress: _effectiveProgress,
      );
    }
    return null;
  }

  Widget? _buildVehicleChangeActions() {
    if (trip.startLocked &&
        trip.legs.every((l) => l.isAssigned) &&
        trip.isAssigned) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          _InfoOnlyBar(
            icon: Icons.lock_clock_rounded,
            message:
                '${TripsStrings.startUnlockHintPrefix}${trip.scheduledLabel}',
            color: AppColors.textSecondary,
            background: AppColors.surfaceAlt,
            border: AppColors.borderDefault,
          ),
        ],
      );
    }

    final action = const TripNextActionResolver().resolve(
      trip,
      expensesReady: expensesReady,
    );
    final legIndex = action.legIndex ?? 1;

    switch (action.kind) {
      case TripNextActionKind.startLeg:
      case TripNextActionKind.startTrip:
        return TripPressScale(
          child: AppButton(
            label: TripsStrings.startVehicleLeg(legIndex),
            onPressed: onStartTrip == null
                ? null
                : () {
                    TripMotion.confirm();
                    onStartTrip!();
                  },
          ),
        );
      case TripNextActionKind.addExpensesLeg:
      case TripNextActionKind.closeLeg:
      case TripNextActionKind.addExpenses:
      case TripNextActionKind.closeTrip:
        return _OngoingActions(
          expensesReady: expensesReady,
          expensesTotal: expensesTotal,
          onAddExpense: onAddExpense,
          onCloseTrip: onCloseTrip,
          closeEnabled: canCloseTrip,
          hasCloseSelfie: hasCloseSelfie,
          hasClosureEvidence: hasClosureEvidence,
          closureProgress: _effectiveProgress,
          addExpenseLabel: TripsStrings.expensesForVehicleLeg(legIndex),
          closeLabel: TripsStrings.closeVehicleLeg(legIndex),
        );
      case TripNextActionKind.completed:
      case TripNextActionKind.none:
        return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final content = _buildActions();
    if (content == null) return const SizedBox.shrink();

    return TripActionBar(
      child: AnimatedSize(
        duration: TripMotion.base,
        curve: TripMotion.enter,
        alignment: Alignment.bottomCenter,
        child: AnimatedSwitcher(
          duration: TripMotion.base,
          switchInCurve: TripMotion.enter,
          transitionBuilder: (child, animation) => FadeTransition(
            opacity: animation,
            child: SlideTransition(
              position: Tween<Offset>(
                begin: const Offset(0, 0.15),
                end: Offset.zero,
              ).animate(animation),
              child: child,
            ),
          ),
          child: KeyedSubtree(key: ValueKey(_variantKey), child: content),
        ),
      ),
    );
  }
}

class _InfoOnlyBar extends StatelessWidget {
  const _InfoOnlyBar({
    required this.icon,
    required this.message,
    required this.color,
    required this.background,
    required this.border,
  });

  final IconData icon;
  final String message;
  final Color color;
  final Color background;
  final Color border;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space12,
        vertical: AppDimensions.space12,
      ),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(color: border),
      ),
      child: Row(
        children: [
          Icon(icon, size: AppDimensions.iconSm, color: color),
          const SizedBox(width: AppDimensions.space10),
          Expanded(
            child: Text(
              message,
              style: AppTextStyles.bodyMedium(
                color: color,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OngoingActions extends StatelessWidget {
  const _OngoingActions({
    required this.expensesReady,
    required this.expensesTotal,
    required this.closeEnabled,
    this.hasCloseSelfie = false,
    this.hasClosureEvidence = false,
    this.closureProgress,
    this.onAddExpense,
    this.onCloseTrip,
    this.addExpenseLabel,
    this.closeLabel,
  });

  final bool expensesReady;
  final double expensesTotal;
  final bool closeEnabled;
  final bool hasCloseSelfie;
  final bool hasClosureEvidence;
  final ClosureProgress? closureProgress;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;
  final String? addExpenseLabel;
  final String? closeLabel;

  String get _hintText {
    if (!expensesReady) return TripsStrings.logExpensesFirst;
    final progress = closureProgress;
    if ((progress?.canResumeAtOtp ?? false) || hasClosureEvidence) {
      return TripsStrings.closureEvidenceSavedHint;
    }
    if (progress?.isReadyToClose ?? false) {
      return TripsStrings.closureReadyToCloseHint;
    }
    if (expensesTotal > 0) {
      return '${TripsStrings.expensesLoggedPrefix} ₹${expensesTotal.toStringAsFixed(0)}';
    }
    if ((progress?.savedExpenseCount ?? 0) > 0) {
      return TripsStrings.savedExpensesHint(progress!.savedExpenseCount);
    }
    if (progress?.zeroExpensesConfirmed ?? false) {
      return TripsStrings.zeroExpensesConfirmedHint;
    }
    return '${TripsStrings.expensesLoggedPrefix} ₹${expensesTotal.toStringAsFixed(0)}';
  }

  String get _closeButtonLabel {
    if (closeLabel != null) return closeLabel!;
    if (closureProgress?.isReadyToClose ?? false) {
      return TripsStrings.completeClosure;
    }
    if ((closureProgress?.canResumeAtOtp ?? false) ||
        hasClosureEvidence ||
        hasCloseSelfie) {
      return TripsStrings.verifyOtp;
    }
    return TripsStrings.closeTrip;
  }

  @override
  Widget build(BuildContext context) {
    final hint = _hintText;
    final closeLabelResolved = _closeButtonLabel;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedContainer(
          duration: TripMotion.base,
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space12,
            vertical: AppDimensions.space10,
          ),
          decoration: BoxDecoration(
            color: expensesReady ? AppColors.successLight : AppColors.infoLight,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(
              color: expensesReady
                  ? AppColors.successBorder
                  : AppColors.infoBorder,
            ),
          ),
          child: Row(
            children: [
              AnimatedSwitcher(
                duration: TripMotion.base,
                transitionBuilder: (child, animation) =>
                    ScaleTransition(scale: animation, child: child),
                child: Icon(
                  expensesReady
                      ? Icons.check_circle_rounded
                      : Icons.info_outline_rounded,
                  key: ValueKey(expensesReady),
                  size: AppDimensions.iconSm,
                  color: expensesReady ? AppColors.success : AppColors.info,
                ),
              ),
              const SizedBox(width: AppDimensions.space10),
              Expanded(
                child: Text(
                  hint,
                  style: AppTextStyles.bodyMedium(
                    color: expensesReady
                        ? AppColors.successText
                        : AppColors.infoText,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: AppDimensions.space12),
        if (!closeEnabled)
          TripPressScale(
            child: AppButton(
              label: addExpenseLabel ?? TripsStrings.addExpense,
              onPressed: onAddExpense == null
                  ? null
                  : () {
                      TripMotion.tap();
                      onAddExpense!();
                    },
            ),
          )
        else
          Row(
            children: [
              Expanded(
                child: TripPressScale(
                  child: AppButton(
                    label: addExpenseLabel ?? TripsStrings.addExpense,
                    onPressed: onAddExpense == null
                        ? null
                        : () {
                            TripMotion.tap();
                            onAddExpense!();
                          },
                    variant: AppButtonVariant.secondary,
                  ),
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: TripPressScale(
                  child: AppButton(
                    label: closeLabelResolved,
                    onPressed: onCloseTrip == null
                        ? null
                        : () {
                            TripMotion.confirm();
                            onCloseTrip!();
                          },
                  ),
                ),
              ),
            ],
          ),
      ],
    );
  }
}
