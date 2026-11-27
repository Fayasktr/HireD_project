import 'package:confetti/confetti.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_report_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_action_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_completion/payout_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_completion/trip_time_labels.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class TripCompletedScreen extends StatefulWidget {
  const TripCompletedScreen({
    super.key,
    required this.trip,
    required this.walletCreditAmount,
    this.newWalletBalance,
    this.payoutHeld = false,
    this.durationLabel,
    this.expensesTotal = 0,
    this.expenses = const [],
    this.hadNoExpenses = false,
  });

  final Trip trip;

  /// Wallet credit from the close/OTP API response (rule 14).
  final double walletCreditAmount;
  final double? newWalletBalance;

  /// True when discrepancy / leg hold blocks wallet credit.
  final bool payoutHeld;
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
      if (!mounted) return;
      if (!widget.payoutHeld) {
        _confetti.play();
      }
      TripMotion.success();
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

    // The gradient hero sits behind the status bar, so use light icons.
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: Stack(
        children: [
          Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    children: [
                      _CompletionHero(
                        amount: widget.walletCreditAmount,
                        newBalance: widget.newWalletBalance,
                        payoutHeld: widget.payoutHeld,
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(
                          AppDimensions.screenPaddingH,
                          AppDimensions.space20,
                          AppDimensions.screenPaddingH,
                          AppDimensions.space24,
                        ),
                        child: TripFadeSlide(
                          index: 3,
                          child: _TripSummaryCard(
                            trip: trip,
                            expensesTotal: widget.expensesTotal,
                            durationLabel: widget.durationLabel,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              TripActionBar(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TripPressScale(
                      child: FilledButton.icon(
                        onPressed: () {
                          TripMotion.confirm();
                          _openReport();
                        },
                        icon: const Icon(Icons.receipt_long_rounded, size: 20),
                        label: const Text(TripsStrings.viewTripReport),
                        style: FilledButton.styleFrom(
                          minimumSize: const Size.fromHeight(52),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    TextButton(
                      onPressed: _backToTrips,
                      style: TextButton.styleFrom(
                        minimumSize: const Size.fromHeight(44),
                        foregroundColor: AppColors.textPrimary,
                      ),
                      child: Text(
                        TripsStrings.backToTrips,
                        style: AppTextStyles.buttonMedium(
                          color: AppColors.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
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
      ),
    );
  }
}

/// Brand-gradient header: animated check, title and the payout reveal.
class _CompletionHero extends StatelessWidget {
  const _CompletionHero({
    required this.amount,
    this.newBalance,
    this.payoutHeld = false,
  });

  final double amount;
  final double? newBalance;
  final bool payoutHeld;

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.paddingOf(context).top;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        topPadding + AppDimensions.space32,
        AppDimensions.screenPaddingH,
        AppDimensions.space32,
      ),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.brandAubergine, AppColors.primary],
        ),
        borderRadius: BorderRadius.vertical(
          bottom: Radius.circular(AppDimensions.sheetTopRadius + 8),
        ),
      ),
      child: Column(
        children: [
          const _SuccessBadge(),
          const SizedBox(height: AppDimensions.space16),
          TripFadeSlide(
            index: 1,
            child: Column(
              children: [
                Text(
                  TripsStrings.tripCompletedTitle,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.titleLarge(
                    color: AppColors.onPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  TripsStrings.otpVerified,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.primaryFixed,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppDimensions.space24),
          TripFadeSlide(
            index: 2,
            child: PayoutHero(
              amount: amount,
              newBalance: newBalance,
              payoutHeld: payoutHeld,
            ),
          ),
        ],
      ),
    );
  }
}

/// White check badge that pops in with an expanding ring.
class _SuccessBadge extends StatelessWidget {
  const _SuccessBadge();

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);

    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: reduce ? 1 : 0, end: 1),
      duration: reduce ? Duration.zero : const Duration(milliseconds: 800),
      builder: (context, t, _) {
        final pop = Curves.elasticOut.transform(t);
        final ring = Curves.easeOut.transform(t);
        return SizedBox(
          width: 96,
          height: 96,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Opacity(
                opacity: (1 - ring).clamp(0.0, 1.0) * 0.5,
                child: Transform.scale(
                  scale: 0.8 + ring * 0.6,
                  child: Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: AppColors.onPrimary,
                        width: 3,
                      ),
                    ),
                  ),
                ),
              ),
              Transform.scale(
                scale: pop,
                child: Container(
                  width: 72,
                  height: 72,
                  decoration: const BoxDecoration(
                    color: AppColors.onPrimary,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.check_rounded,
                    size: 44,
                    color: AppColors.success,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Secondary trip context — route plus quick facts, below the payout.
class _TripSummaryCard extends StatelessWidget {
  const _TripSummaryCard({
    required this.trip,
    required this.expensesTotal,
    this.durationLabel,
  });

  final Trip trip;
  final double expensesTotal;
  final String? durationLabel;

  @override
  Widget build(BuildContext context) {
    final pickup = trip.pickupAddress.trim().isEmpty
        ? 'Pickup'
        : trip.pickupAddress;
    final drop = trip.dropAddress.trim().isEmpty ? 'Drop-off' : trip.dropAddress;
    final startedLabel = TripTimeLabels.started(trip);

    final facts = <(IconData, String)>[
      (Icons.tag_rounded, '#${trip.code}'),
      if (durationLabel != null && durationLabel!.isNotEmpty)
        (Icons.timer_outlined, durationLabel!),
      if (startedLabel != null)
        (Icons.play_circle_outline_rounded, startedLabel),
      if (expensesTotal > 0)
        (
          Icons.receipt_long_outlined,
          '${TripsStrings.stepExpenses} ₹${expensesTotal.toStringAsFixed(0)}',
        ),
    ];

    return TripSurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TripSectionHeader(
            icon: Icons.route_rounded,
            title: TripsStrings.tripDetailsTitle,
          ),
          const SizedBox(height: AppDimensions.space16),
          TripRouteTimeline(pickup: pickup, drop: drop, compact: true),
          const SizedBox(height: AppDimensions.space16),
          Wrap(
            spacing: AppDimensions.space8,
            runSpacing: AppDimensions.space8,
            children: [
              for (final (icon, label) in facts)
                TripPill(label: label, icon: icon),
            ],
          ),
        ],
      ),
    );
  }
}
