import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_action_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_circle_button.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_completion/payout_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_completion/trip_time_labels.dart';
import 'package:flutter/material.dart';

class TripReportScreen extends StatelessWidget {
  const TripReportScreen({
    super.key,
    required this.trip,
    required this.walletCreditAmount,
    this.durationLabel,
    this.expensesTotal = 0,
    this.expenses = const [],
    this.hadNoExpenses = false,
  });

  /// Bubbled to [TripCompletedScreen] so the whole close-trip stack can leave
  /// without [Navigator.popUntil] wiping the main shell.
  static const Object leaveToTrips = Object();

  final Trip trip;
  final double walletCreditAmount;
  final String? durationLabel;
  final double expensesTotal;
  final List<LoggedExpense> expenses;
  final bool hadNoExpenses;

  @override
  Widget build(BuildContext context) {
    final startedLabel = TripTimeLabels.started(trip) ?? TripsStrings.noTime;
    final closedLabel = TripTimeLabels.closed(trip) ?? TripsStrings.noTime;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        backgroundColor: AppColors.scaffoldBackground,
        automaticallyImplyLeading: false,
        leadingWidth: 64,
        leading: Padding(
          padding: const EdgeInsets.only(left: AppDimensions.space16),
          child: Center(
            child: TripCircleButton(
              icon: Icons.arrow_back_ios_new_rounded,
              tooltip: TripsStrings.back,
              size: 40,
              onPressed: () => Navigator.pop(context),
            ),
          ),
        ),
        title: Text(
          TripsStrings.tripReportTitle,
          style: AppTextStyles.titleMedium(),
        ),
        centerTitle: true,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          AppDimensions.space8,
          AppDimensions.screenPaddingH,
          AppDimensions.space24,
        ),
        child: Column(
          children: [
            TripFadeSlide(index: 0, child: _SummaryCard(trip: trip)),
            const SizedBox(height: AppDimensions.space16),
            TripFadeSlide(
              index: 1,
              child: _RouteCard(
                trip: trip,
                startedLabel: startedLabel,
                closedLabel: closedLabel,
                durationLabel: durationLabel,
              ),
            ),
            const SizedBox(height: AppDimensions.space16),
            TripFadeSlide(
              index: 2,
              child: _ExpensesCard(
                total: expensesTotal,
                expenses: expenses,
                hadNoExpenses: hadNoExpenses,
              ),
            ),
            const SizedBox(height: AppDimensions.space16),
            TripFadeSlide(
              index: 3,
              child: PayoutCard(amount: walletCreditAmount),
            ),
          ],
        ),
      ),
      bottomNavigationBar: TripActionBar(
        child: TripPressScale(
          child: FilledButton(
            onPressed: () {
              TripMotion.confirm();
              Navigator.of(context).pop(leaveToTrips);
            },
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
            ),
            child: const Text(TripsStrings.backToTrips),
          ),
        ),
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.trip});

  final Trip trip;

  @override
  Widget build(BuildContext context) {
    return TripSurfaceCard(
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  TripsStrings.tripCodeLabel(trip.code),
                  style: AppTextStyles.titleMedium(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  '${trip.scheduledLabel} · ${trip.company}',
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          const TripPill(
            label: TripsStrings.closedBadge,
            tone: TripPillTone.success,
            showDot: true,
            caps: true,
          ),
        ],
      ),
    );
  }
}

class _RouteCard extends StatelessWidget {
  const _RouteCard({
    required this.trip,
    required this.startedLabel,
    required this.closedLabel,
    this.durationLabel,
  });

  final Trip trip;
  final String startedLabel;
  final String closedLabel;
  final String? durationLabel;

  @override
  Widget build(BuildContext context) {
    final duration = durationLabel;

    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TripSectionHeader(
            icon: Icons.route_rounded,
            title: TripsStrings.routeTitle,
          ),
          const SizedBox(height: AppDimensions.space16),
          TripRouteTimeline(
            pickup: trip.pickupAddress,
            drop: trip.dropAddress,
            pickupCaption: '${TripsStrings.startedPrefix} $startedLabel',
            dropCaption: '${TripsStrings.closedPrefix} $closedLabel',
          ),
          const SizedBox(height: AppDimensions.space16),
          Wrap(
            spacing: AppDimensions.space8,
            runSpacing: AppDimensions.space8,
            children: [
              TripPill(
                icon: Icons.straighten_rounded,
                label: '${trip.distanceKm.toStringAsFixed(0)} km',
              ),
              TripPill(
                icon: Icons.timer_outlined,
                label: duration == null || duration.isEmpty
                    ? TripsStrings.noTime
                    : duration,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ExpensesCard extends StatelessWidget {
  const _ExpensesCard({
    required this.total,
    required this.expenses,
    required this.hadNoExpenses,
  });

  final double total;
  final List<LoggedExpense> expenses;
  final bool hadNoExpenses;

  @override
  Widget build(BuildContext context) {
    final isEmpty = hadNoExpenses || expenses.isEmpty;

    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TripSectionHeader(
            icon: Icons.receipt_long_outlined,
            title: TripsStrings.expensesTitle,
            trailing: Text(
              '₹${total.toStringAsFixed(0)}',
              style: AppTextStyles.titleSmall(fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          if (isEmpty)
            Text(
              hadNoExpenses
                  ? TripsStrings.noExpensesOnTrip
                  : TripsStrings.noExpensesLogged,
              style: AppTextStyles.bodySmall(color: AppColors.textMuted),
            )
          else
            for (var i = 0; i < expenses.length; i++) ...[
              if (i > 0) const Divider(height: 1, color: AppColors.divider),
              Padding(
                padding: const EdgeInsets.symmetric(
                  vertical: AppDimensions.space10,
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        expenses[i].type,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                    Text(
                      '₹${expenses[i].amount.toStringAsFixed(0)}',
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          const SizedBox(height: AppDimensions.space8),
          Text(
            'Expenses are not part of your payout split.',
            style: AppTextStyles.caption(color: AppColors.textMuted),
          ),
        ],
      ),
    );
  }
}
