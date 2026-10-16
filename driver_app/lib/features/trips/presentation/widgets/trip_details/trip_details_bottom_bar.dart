import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

class TripDetailsBottomBar extends StatelessWidget {
  const TripDetailsBottomBar({
    super.key,
    required this.trip,
    required this.canCloseTrip,
    required this.expensesReady,
    required this.expensesTotal,
    this.onStartTrip,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final Trip trip;
  final bool canCloseTrip;
  final bool expensesReady;
  final double expensesTotal;
  final VoidCallback? onStartTrip;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  Widget? _buildActions() {
    // Approved concern: block start (assigned) and add-expense (ongoing).
    if (trip.concernApproved) {
      if (trip.status == TripStatus.assigned) {
        return const _InfoOnlyBar(
          icon: Icons.block,
          message: TripsStrings.concernApprovedAssignedHint,
          color: AppColors.successText,
          background: AppColors.successLight,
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
            ),
            const SizedBox(height: AppDimensions.space8),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: canCloseTrip ? onCloseTrip : null,
                icon: Icon(
                  canCloseTrip
                      ? Icons.check_circle_outline
                      : Icons.lock_outline_rounded,
                  size: 18,
                ),
                label: const Text(TripsStrings.closeTrip),
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
              ),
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
      );
    }

    if (trip.status == TripStatus.assigned && !trip.startLocked) {
      return FilledButton.icon(
        onPressed: onStartTrip,
        icon: const Icon(Icons.play_arrow_rounded),
        label: const Text(TripsStrings.startTrip),
        style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
      );
    }
    if (trip.status == TripStatus.assigned && trip.startLocked) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              const Icon(
                Icons.lock_outline_rounded,
                size: 16,
                color: AppColors.textMuted,
              ),
              const SizedBox(width: AppDimensions.space6),
              Expanded(
                child: Text(
                  'You can start this trip on ${trip.scheduledLabel}',
                  style: AppTextStyles.caption(color: AppColors.textMuted),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space8),
          FilledButton.icon(
            onPressed: null,
            icon: const Icon(Icons.lock_outline_rounded),
            label: const Text(TripsStrings.startTrip),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(48),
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
      );
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final content = _buildActions();
    if (content == null) return const SizedBox.shrink();

    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV,
        AppDimensions.screenPaddingH,
        AppDimensions.bottomBarPaddingV + bottomInset,
      ),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        border: const Border(top: BorderSide(color: AppColors.borderDefault)),
        boxShadow: [
          BoxShadow(
            color: AppColors.textPrimary.withValues(alpha: 0.06),
            offset: const Offset(0, -4),
            blurRadius: 16,
          ),
        ],
      ),
      child: content,
    );
  }
}

class _InfoOnlyBar extends StatelessWidget {
  const _InfoOnlyBar({
    required this.icon,
    required this.message,
    required this.color,
    required this.background,
  });

  final IconData icon;
  final String message;
  final Color color;
  final Color background;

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
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(width: AppDimensions.space8),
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

class _OngoingActions extends StatelessWidget {
  const _OngoingActions({
    required this.expensesReady,
    required this.expensesTotal,
    required this.closeEnabled,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final bool expensesReady;
  final double expensesTotal;
  final bool closeEnabled;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  @override
  Widget build(BuildContext context) {
    final hint = expensesReady
        ? '${TripsStrings.expensesLoggedPrefix} ₹${expensesTotal.toStringAsFixed(0)}'
        : TripsStrings.logExpensesFirst;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Icon(
              expensesReady ? Icons.check_circle : Icons.info_outline_rounded,
              size: 16,
              color: expensesReady ? AppColors.success : AppColors.info,
            ),
            const SizedBox(width: AppDimensions.space6),
            Expanded(
              child: Text(
                hint,
                style: AppTextStyles.caption(
                  color: expensesReady
                      ? AppColors.successText
                      : AppColors.infoText,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.space8),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: onAddExpense,
                icon: const Icon(Icons.receipt_long_outlined, size: 18),
                label: const Text(TripsStrings.addExpense),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(48, 48),
                  foregroundColor: AppColors.textPrimary,
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: FilledButton.icon(
                onPressed: closeEnabled ? onCloseTrip : null,
                icon: Icon(
                  closeEnabled
                      ? Icons.check_circle_outline
                      : Icons.lock_outline_rounded,
                  size: 18,
                ),
                label: const Text(TripsStrings.closeTrip),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
