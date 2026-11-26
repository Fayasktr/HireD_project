import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_action_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:flutter/material.dart';

/// Status-driven action bar for trip details.
///
/// Swaps (with a short size/fade transition) between start, locked-start,
/// concern info, and the ongoing add-expense / close actions.
class TripDetailsBottomBar extends StatelessWidget {
  const TripDetailsBottomBar({
    super.key,
    required this.trip,
    required this.canCloseTrip,
    required this.expensesReady,
    required this.expensesTotal,
    this.hasCloseSelfie = false,
    this.onStartTrip,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final Trip trip;
  final bool canCloseTrip;
  final bool expensesReady;
  final double expensesTotal;
  final bool hasCloseSelfie;
  final VoidCallback? onStartTrip;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  static const double _buttonHeight = 52;

  /// Identity of the visible variant — drives the animated swap.
  String get _variantKey {
    if (trip.concernApproved) return 'approved-${trip.status.name}';
    if (trip.concernPending && trip.status == TripStatus.assigned) {
      return 'pending';
    }
    if (trip.isVehicleChangeExchange) {
      final action = const TripNextActionResolver().resolve(
        trip,
        expensesReady: expensesReady,
      );
      return 'vc-${action.kind.name}-${action.legIndex}-$hasCloseSelfie';
    }
    if (trip.status == TripStatus.assigned) {
      return trip.startLocked ? 'locked' : 'start';
    }
    return '${trip.status.name}-$hasCloseSelfie';
  }

  Widget? _buildActions() {
    // Approved concern: block start (assigned) and add-expense (ongoing).
    if (trip.concernApproved) {
      if (trip.status == TripStatus.assigned) {
        return const _InfoOnlyBar(
          icon: Icons.block_rounded,
          message: TripsStrings.concernApprovedAssignedHint,
          color: AppColors.successText,
          background: AppColors.successLight,
          border: AppColors.successBorder,
        );
      }
      if (trip.status == TripStatus.ongoing) {
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const _InfoOnlyBar(
              icon: Icons.info_outline_rounded,
              message: TripsStrings.concernApprovedOngoingHint,
              color: AppColors.successText,
              background: AppColors.successLight,
              border: AppColors.successBorder,
            ),
            const SizedBox(height: AppDimensions.space12),
            _CloseButton(
              enabled: canCloseTrip,
              onPressed: onCloseTrip,
              height: _buttonHeight,
              hasCloseSelfie: hasCloseSelfie,
            ),
          ],
        );
      }
      return null;
    }

    // Pending concern on assigned: do not offer Start.
    if (trip.concernPending && trip.status == TripStatus.assigned) {
      return const _InfoOnlyBar(
        icon: Icons.hourglass_top_rounded,
        message: TripsStrings.concernUnderReview,
        color: AppColors.warningText,
        background: AppColors.warningLight,
        border: AppColors.warningBorder,
      );
    }

    if (trip.isVehicleChangeExchange) {
      return _buildVehicleChangeActions();
    }

    if (trip.status == TripStatus.assigned && !trip.startLocked) {
      return TripPressScale(
        child: FilledButton.icon(
          onPressed: onStartTrip == null
              ? null
              : () {
                  TripMotion.confirm();
                  onStartTrip!();
                },
          icon: const Icon(Icons.play_arrow_rounded, size: 24),
          label: const Text(TripsStrings.startTrip),
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(_buttonHeight),
          ),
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
            background: AppColors.chipBackground,
            border: AppColors.borderSubtle,
            dense: true,
          ),
          const SizedBox(height: AppDimensions.space12),
          FilledButton.icon(
            onPressed: null,
            icon: const Icon(Icons.lock_outline_rounded),
            label: const Text(TripsStrings.startTrip),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(_buttonHeight),
            ),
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
        height: _buttonHeight,
        hasCloseSelfie: hasCloseSelfie,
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
            background: AppColors.chipBackground,
            border: AppColors.borderSubtle,
            dense: true,
          ),
          const SizedBox(height: AppDimensions.space12),
          FilledButton.icon(
            onPressed: null,
            icon: const Icon(Icons.lock_outline_rounded),
            label: Text(TripsStrings.startVehicleLeg(1)),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(_buttonHeight),
            ),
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
          child: FilledButton.icon(
            onPressed: onStartTrip == null
                ? null
                : () {
                    TripMotion.confirm();
                    onStartTrip!();
                  },
            icon: const Icon(Icons.play_arrow_rounded, size: 24),
            label: Text(TripsStrings.startVehicleLeg(legIndex)),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(_buttonHeight),
            ),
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
          height: _buttonHeight,
          hasCloseSelfie: hasCloseSelfie,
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
    this.dense = false,
  });

  final IconData icon;
  final String message;
  final Color color;
  final Color background;
  final Color border;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(
        horizontal: AppDimensions.space12,
        vertical: dense ? AppDimensions.space10 : AppDimensions.space12,
      ),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(color: border),
      ),
      child: Row(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: AppDimensions.space10),
          Expanded(
            child: Text(
              message,
              style: AppTextStyles.bodySmall(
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

class _CloseButton extends StatelessWidget {
  const _CloseButton({
    required this.enabled,
    required this.onPressed,
    required this.height,
    this.hasCloseSelfie = false,
    this.labelOverride,
  });

  final bool enabled;
  final VoidCallback? onPressed;
  final double height;
  final bool hasCloseSelfie;
  final String? labelOverride;

  @override
  Widget build(BuildContext context) {
    final label = labelOverride ??
        (hasCloseSelfie ? TripsStrings.verifyOtp : TripsStrings.closeTrip);
    return TripPressScale(
      enabled: enabled,
      child: FilledButton.icon(
        onPressed: enabled
            ? () {
                TripMotion.confirm();
                onPressed?.call();
              }
            : null,
        icon: Icon(
          enabled
              ? Icons.check_circle_outline_rounded
              : Icons.lock_outline_rounded,
          size: 20,
        ),
        label: Text(label),
        style: FilledButton.styleFrom(minimumSize: Size.fromHeight(height)),
      ),
    );
  }
}

class _OngoingActions extends StatelessWidget {
  const _OngoingActions({
    required this.expensesReady,
    required this.expensesTotal,
    required this.closeEnabled,
    required this.height,
    this.hasCloseSelfie = false,
    this.onAddExpense,
    this.onCloseTrip,
    this.addExpenseLabel,
    this.closeLabel,
  });

  final bool expensesReady;
  final double expensesTotal;
  final bool closeEnabled;
  final double height;
  final bool hasCloseSelfie;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;
  final String? addExpenseLabel;
  final String? closeLabel;

  @override
  Widget build(BuildContext context) {
    final hint = expensesReady
        ? '${TripsStrings.expensesLoggedPrefix} ₹${expensesTotal.toStringAsFixed(0)}'
        : TripsStrings.logExpensesFirst;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Hint flips info → success as soon as expenses are logged.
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
                  size: 20,
                  color: expensesReady ? AppColors.success : AppColors.info,
                ),
              ),
              const SizedBox(width: AppDimensions.space10),
              Expanded(
                child: Text(
                  hint,
                  style: AppTextStyles.bodySmall(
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
        Row(
          children: [
            Expanded(
              child: TripPressScale(
                child: OutlinedButton.icon(
                  onPressed: onAddExpense == null
                      ? null
                      : () {
                          TripMotion.tap();
                          onAddExpense!();
                        },
                  icon: const Icon(Icons.receipt_long_outlined, size: 20),
                  label: Text(addExpenseLabel ?? TripsStrings.addExpense),
                  style: OutlinedButton.styleFrom(
                    minimumSize: Size(48, height),
                    foregroundColor: AppColors.textPrimary,
                    side: const BorderSide(color: AppColors.borderStrong),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusLg,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: _CloseButton(
                enabled: closeEnabled,
                onPressed: onCloseTrip,
                height: height,
                hasCloseSelfie: hasCloseSelfie,
                labelOverride: closeLabel,
              ),
            ),
          ],
        ),
      ],
    );
  }
}
