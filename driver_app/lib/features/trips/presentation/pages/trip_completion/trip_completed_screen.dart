import 'package:confetti/confetti.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_report_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_completion/payout_card.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

class TripCompletedScreen extends StatefulWidget {
  const TripCompletedScreen({
    super.key,
    required this.trip,
    required this.walletCreditAmount,
    this.newWalletBalance,
    this.durationLabel,
    this.expensesTotal = 0,
    this.expenses = const [],
    this.hadNoExpenses = false,
  });

  final Trip trip;

  /// Wallet credit from the close/OTP API response (rule 14).
  final double walletCreditAmount;
  final double? newWalletBalance;
  final String? durationLabel;
  final double expensesTotal;
  final List<LoggedExpense> expenses;
  final bool hadNoExpenses;

  @override
  State<TripCompletedScreen> createState() => _TripCompletedScreenState();
}

class _TripCompletedScreenState extends State<TripCompletedScreen> {
  late final ConfettiController _confetti;

  @override
  void initState() {
    super.initState();
    _confetti = ConfettiController(duration: const Duration(seconds: 2));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _confetti.play();
    });
  }

  @override
  void dispose() {
    _confetti.dispose();
    super.dispose();
  }

  /// Result bubbled to the opener so it can leave the close-trip flow.
  static const Object leaveToTrips = Object();

  void _backToTrips() {
    Navigator.of(context).pop(leaveToTrips);
  }

  Future<void> _openReport() async {
    final result = await Navigator.of(context).push<Object?>(
      MaterialPageRoute<Object?>(
        builder: (_) => TripReportScreen(
          trip: widget.trip,
          walletCreditAmount: widget.walletCreditAmount,
          durationLabel: widget.durationLabel,
          expensesTotal: widget.expensesTotal,
          expenses: widget.expenses,
          hadNoExpenses: widget.hadNoExpenses,
        ),
      ),
    );
    if (!mounted) return;
    if (identical(result, TripReportScreen.leaveToTrips)) {
      Navigator.of(context).pop(leaveToTrips);
    }
  }

  @override
  Widget build(BuildContext context) {
    final trip = widget.trip;
    final payout = widget.walletCreditAmount;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: Stack(
        children: [
          SafeArea(
            child: Column(
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.screenPaddingH,
                      vertical: AppDimensions.space24,
                    ),
                    child: Column(
                      children: [
                        Container(
                          width: 72,
                          height: 72,
                          decoration: const BoxDecoration(
                            color: AppColors.successDark,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.check_rounded,
                            color: AppColors.onPrimary,
                            size: 40,
                          ),
                        ),
                        const SizedBox(height: AppDimensions.space16),
                        Text(
                          TripsStrings.tripCompletedTitle,
                          style: AppTextStyles.titleLarge(),
                        ),
                        const SizedBox(height: AppDimensions.space6),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.check_circle,
                              size: 16,
                              color: AppColors.success,
                            ),
                            const SizedBox(width: AppDimensions.space6),
                            Text(
                              TripsStrings.otpVerified,
                              style: AppTextStyles.bodySmall(
                                color: AppColors.successText,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: AppDimensions.space24),
                        PayoutCard(
                          amount: payout,
                          newBalance: widget.newWalletBalance,
                        ),
                        const SizedBox(height: AppDimensions.space16),
                        _SummaryCard(
                          trip: trip,
                          payout: payout,
                          expensesTotal: widget.expensesTotal,
                          durationLabel: widget.durationLabel,
                        ),
                      ],
                    ),
                  ),
                ),
                PrimaryBottomBar(
                  label: TripsStrings.viewTripReport,
                  onPressed: _openReport,
                ),
                TextButton(
                  onPressed: _backToTrips,
                  child: Text(
                    TripsStrings.backToTrips,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                SizedBox(height: MediaQuery.paddingOf(context).bottom),
              ],
            ),
          ),
          Align(
            alignment: Alignment.topCenter,
            child: ConfettiWidget(
              confettiController: _confetti,
              blastDirectionality: BlastDirectionality.explosive,
              numberOfParticles: 50,
              shouldLoop: false,
              colors: const [
                AppColors.primary,
                AppColors.success,
                AppColors.brandAccent,
                AppColors.info,
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({
    required this.trip,
    required this.payout,
    required this.expensesTotal,
    this.durationLabel,
  });

  final Trip trip;
  final double payout;
  final double expensesTotal;
  final String? durationLabel;

  static const _timeFormatter = TripTimeFormatter();

  String? get _startedAtLabel {
    final startedAt = trip.startedAt;
    if (startedAt == null) return null;
    return _timeFormatter.formatForDisplay(
      startedAt,
      deviceTimeZoneOffset: DateTime.now().timeZoneOffset,
    );
  }

  @override
  Widget build(BuildContext context) {
    final duration = durationLabel ?? '—';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        children: [
          _row('Trip', '#${trip.code}'),
          const Divider(
            height: AppDimensions.space24,
            color: AppColors.divider,
          ),
          _row(
            'Route',
            trip.routeShortLabel ??
                '${trip.pickupAddress} → ${trip.dropAddress}',
            valueBold: true,
          ),
          const Divider(
            height: AppDimensions.space24,
            color: AppColors.divider,
          ),
          _row(
            'Your share',
            '₹${payout.toStringAsFixed(0)}',
            valueColor: AppColors.primary,
          ),
          const Divider(
            height: AppDimensions.space24,
            color: AppColors.divider,
          ),
          _row(
            'Expenses logged',
            '₹${expensesTotal.toStringAsFixed(0)}',
            subtitle: 'Not part of the split',
          ),
          if (_startedAtLabel != null) ...[
            const Divider(
              height: AppDimensions.space24,
              color: AppColors.divider,
            ),
            _row('Started', _startedAtLabel!, valueBold: true),
          ],
          const Divider(
            height: AppDimensions.space24,
            color: AppColors.divider,
          ),
          _row('Duration', duration, valueBold: true),
        ],
      ),
    );
  }

  Widget _row(
    String label,
    String value, {
    Color? valueColor,
    bool valueBold = false,
    String? subtitle,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              if (subtitle != null)
                Text(
                  subtitle,
                  style: AppTextStyles.caption(color: AppColors.textMuted),
                ),
            ],
          ),
        ),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: AppTextStyles.bodyMedium(
              color: valueColor ?? AppColors.textPrimary,
              fontWeight: valueBold ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
