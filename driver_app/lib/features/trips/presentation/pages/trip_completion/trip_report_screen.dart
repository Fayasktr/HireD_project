import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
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

  static const _timeFormatter = TripTimeFormatter();

  String? _startedAtLabel(Trip trip) {
    final startedAt = trip.startedAt;
    if (startedAt == null) return null;
    return _timeFormatter.formatForDisplay(
      startedAt,
      deviceTimeZoneOffset: DateTime.now().timeZoneOffset,
    );
  }

  @override
  Widget build(BuildContext context) {
    final payout = walletCreditAmount;
    final startedLabel = _startedAtLabel(trip) ?? '10:34 AM';
    final duration = durationLabel ?? '—';

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        backgroundColor: AppColors.scaffoldBackground,
        leading: IconButton(
          onPressed: () => Navigator.pop(context),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: AppDimensions.iconSm,
          ),
        ),
        title: Text(
          TripsStrings.tripReportTitle,
          style: AppTextStyles.titleMedium(),
        ),
        centerTitle: true,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
          vertical: AppDimensions.space8,
        ),
        child: Column(
          children: [
            _Card(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          TripsStrings.tripCodeLabel(trip.code),
                          style: AppTextStyles.titleSmall(
                            fontWeight: FontWeight.w700,
                          ),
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
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.space8,
                      vertical: AppDimensions.space4,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.successLight,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                    ),
                    child: Text(
                      '● Closed',
                      style: AppTextStyles.statusBadge(
                        color: AppColors.successText,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            _Card(
              child: Column(
                children: [
                  _Endpoint(
                    color: AppColors.success,
                    title: trip.pickupAddress,
                    subtitle: 'Started $startedLabel',
                  ),
                  const Padding(
                    padding: EdgeInsets.only(left: 6),
                    child: SizedBox(
                      height: 20,
                      child: VerticalDivider(width: 2, thickness: 1),
                    ),
                  ),
                  _Endpoint(
                    color: AppColors.primary,
                    title: trip.dropAddress,
                    subtitle: 'Closed $startedLabel',
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(AppDimensions.space8),
                    decoration: BoxDecoration(
                      color: AppColors.brandLight,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          '${trip.distanceKm.toStringAsFixed(0)} km',
                          style: AppTextStyles.caption(
                            color: AppColors.primaryDark,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(width: AppDimensions.space16),
                        Text(
                          duration,
                          style: AppTextStyles.caption(
                            color: AppColors.primaryDark,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            _Card(
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Expenses',
                          style: AppTextStyles.titleSmall(),
                        ),
                      ),
                      Text(
                        '₹${expensesTotal.toStringAsFixed(0)}',
                        style: AppTextStyles.titleSmall(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  if (hadNoExpenses || expenses.isEmpty)
                    Text(
                      hadNoExpenses
                          ? 'No expenses on this trip'
                          : 'No expenses logged',
                      style: AppTextStyles.bodySmall(
                        color: AppColors.textMuted,
                      ),
                    )
                  else
                    ...expenses.map(
                      (e) => Padding(
                        padding: const EdgeInsets.only(
                          bottom: AppDimensions.space8,
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                e.type,
                                style: AppTextStyles.bodyMedium(),
                              ),
                            ),
                            Text(
                              '₹${e.amount.toStringAsFixed(0)}',
                              style: AppTextStyles.bodyMedium(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  const SizedBox(height: AppDimensions.space8),
                  Text(
                    'Expenses are not part of your payout split.',
                    style: AppTextStyles.caption(color: AppColors.textMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppDimensions.space12),
            _Card(
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Payout',
                          style: AppTextStyles.titleSmall(),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: AppDimensions.space8,
                          vertical: AppDimensions.space4,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.successLight,
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusMd,
                          ),
                        ),
                        child: Text(
                          'CREDITED',
                          style: AppTextStyles.statusBadge(
                            color: AppColors.successText,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(AppDimensions.space16),
                    decoration: BoxDecoration(
                      color: AppColors.successLight,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusMd,
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                TripsStrings.yourPayout,
                                style: AppTextStyles.bodyMedium(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                'Credited to your wallet',
                                style: AppTextStyles.caption(
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '₹${payout.toStringAsFixed(0)}',
                          style: AppTextStyles.titleLarge(
                            color: AppColors.successDark,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppDimensions.space24),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () {
                  Navigator.of(context).pop(leaveToTrips);
                },
                style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                child: const Text(TripsStrings.backToTrips),
              ),
            ),
            const SizedBox(height: AppDimensions.space24),
          ],
        ),
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: child,
    );
  }
}

class _Endpoint extends StatelessWidget {
  const _Endpoint({
    required this.color,
    required this.title,
    required this.subtitle,
  });

  final Color color;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Icon(Icons.circle_outlined, size: 14, color: color),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTextStyles.bodyMedium(fontWeight: FontWeight.w600),
              ),
              Text(
                subtitle,
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
