import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/data/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

class TripDetailsBottomBar extends StatelessWidget {
  const TripDetailsBottomBar({
    super.key,
    required this.trip,
    this.onStartTrip,
    this.onAddExpense,
    this.onCloseTrip,
  });

  final TripUiModel trip;
  final VoidCallback? onStartTrip;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;

  @override
  Widget build(BuildContext context) {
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
      child: switch (trip.status) {
        TripUiStatus.assigned => FilledButton.icon(
            onPressed: onStartTrip,
            icon: const Icon(Icons.play_arrow_rounded),
            label: const Text(TripsStrings.startTrip),
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          ),
        TripUiStatus.assignedStartLocked => Column(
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
          ),
        TripUiStatus.ongoing => _OngoingActions(
            trip: trip,
            onAddExpense: onAddExpense,
            onCloseTrip: onCloseTrip,
            closeEnabled: false,
          ),
        TripUiStatus.ongoingExpensesLogged => _OngoingActions(
            trip: trip,
            onAddExpense: onAddExpense,
            onCloseTrip: onCloseTrip,
            closeEnabled: true,
          ),
        TripUiStatus.closePending => _OngoingActions(
            trip: trip,
            onAddExpense: onAddExpense,
            onCloseTrip: null,
            closeEnabled: false,
            closeLabel: 'Completing The Trip',
            closeIcon: Icons.hourglass_top_rounded,
          ),
        TripUiStatus.closed => const SizedBox.shrink(),
      },
    );
  }
}

class _OngoingActions extends StatelessWidget {
  const _OngoingActions({
    required this.trip,
    required this.closeEnabled,
    this.onAddExpense,
    this.onCloseTrip,
    this.closeLabel = TripsStrings.closeTrip,
    this.closeIcon = Icons.check_circle_outline,
  });

  final TripUiModel trip;
  final bool closeEnabled;
  final VoidCallback? onAddExpense;
  final VoidCallback? onCloseTrip;
  final String closeLabel;
  final IconData closeIcon;

  @override
  Widget build(BuildContext context) {
    final hint = trip.expensesReady
        ? '${TripsStrings.expensesLoggedPrefix} ₹${trip.expensesTotal.toStringAsFixed(0)}'
        : TripsStrings.logExpensesFirst;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Icon(
              trip.expensesReady
                  ? Icons.check_circle
                  : Icons.info_outline_rounded,
              size: 16,
              color: trip.expensesReady ? AppColors.success : AppColors.info,
            ),
            const SizedBox(width: AppDimensions.space6),
            Expanded(
              child: Text(
                hint,
                style: AppTextStyles.caption(
                  color: trip.expensesReady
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
              flex: 2,
              child: FilledButton.icon(
                onPressed: closeEnabled ? onCloseTrip : null,
                icon: Icon(
                  closeEnabled ? closeIcon : Icons.lock_outline_rounded,
                  size: 18,
                ),
                label: Text(closeLabel),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(48, 48),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
