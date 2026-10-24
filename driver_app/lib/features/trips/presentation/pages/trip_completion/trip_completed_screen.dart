import 'package:confetti/confetti.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_report_screen.dart';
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
                        const Icon(
                          Icons.check_circle_rounded,
                          color: AppColors.success,
                          size: 40,
                        ),
                        const SizedBox(height: AppDimensions.space8),
                        Text(
                          TripsStrings.tripCompletedTitle,
                          style: AppTextStyles.titleMedium(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: AppDimensions.space4),
                        Text(
                          TripsStrings.otpVerified,
                          style: AppTextStyles.caption(
                            color: AppColors.successText,
                          ),
                        ),
                        const SizedBox(height: AppDimensions.space24),
                        _PayoutHero(
                          amount: payout,
                          newBalance: widget.newWalletBalance,
                        ),
                        const SizedBox(height: AppDimensions.space20),
                        _CompactTripMeta(
                          trip: trip,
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

/// Dominant payout — the primary thing the driver looks for.
class _PayoutHero extends StatelessWidget {
  const _PayoutHero({required this.amount, this.newBalance});

  final double amount;
  final double? newBalance;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space20,
        vertical: AppDimensions.space24,
      ),
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Column(
        children: [
          Text(
            TripsStrings.yourPayout,
            style: AppTextStyles.bodyMedium(
              color: AppColors.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          Text(
            '₹${amount.toStringAsFixed(0)}',
            style: AppTextStyles.displayLarge(
              color: AppColors.primaryDark,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space10,
              vertical: AppDimensions.space6,
            ),
            decoration: BoxDecoration(
              color: AppColors.successLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.circle, size: 8, color: AppColors.success),
                const SizedBox(width: AppDimensions.space6),
                Text(
                  TripsStrings.addedToWallet,
                  style: AppTextStyles.caption(
                    color: AppColors.successText,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          if (newBalance != null) ...[
            const SizedBox(height: AppDimensions.space10),
            Text(
              'New balance ₹${newBalance!.toStringAsFixed(0)}',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
        ],
      ),
    );
  }
}

/// Secondary trip context — compact, not competing with payout.
class _CompactTripMeta extends StatelessWidget {
  const _CompactTripMeta({
    required this.trip,
    required this.expensesTotal,
    this.durationLabel,
  });

  final Trip trip;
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
    final pickup = trip.pickupAddress.trim().isEmpty
        ? 'Pickup'
        : trip.pickupAddress;
    final drop =
        trip.dropAddress.trim().isEmpty ? 'Drop-off' : trip.dropAddress;
    final metaParts = <String>[
      '#${trip.code}',
      if (expensesTotal > 0) 'Expenses ₹${expensesTotal.toStringAsFixed(0)}',
      if (_startedAtLabel != null) 'Started ${_startedAtLabel!}',
      if (durationLabel != null && durationLabel!.isNotEmpty)
        durationLabel!
      else
        '',
    ].where((p) => p.isNotEmpty).toList();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Trip details',
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(top: 2),
                child: Icon(
                  Icons.circle,
                  size: 8,
                  color: AppColors.success,
                ),
              ),
              const SizedBox(width: AppDimensions.space8),
              Expanded(
                child: Text(
                  pickup,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          const Padding(
            padding: EdgeInsets.only(left: 3),
            child: SizedBox(
              height: 12,
              child: VerticalDivider(
                width: 2,
                thickness: 1,
                color: AppColors.divider,
              ),
            ),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(top: 2),
                child: Icon(
                  Icons.location_on,
                  size: 12,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(width: AppDimensions.space6),
              Expanded(
                child: Text(
                  drop,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            ],
          ),
          if (metaParts.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.space8),
            Text(
              metaParts.join(' · '),
              style: AppTextStyles.caption(color: AppColors.textMuted),
            ),
          ],
        ],
      ),
    );
  }
}
