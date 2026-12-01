import 'package:confetti/confetti.dart';
import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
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
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';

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
  final double walletCreditAmount;
  final double? newWalletBalance;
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
    final held = widget.payoutHeld;

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        automaticallyImplyLeading: false,
        backgroundColor: AppColors.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      body: Stack(
        children: [
          ListView(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
              AppDimensions.screenPaddingH,
              AppDimensions.space24,
            ),
            children: [
              _CompletionStatusHeader(payoutHeld: held),
              const SizedBox(height: AppDimensions.space20),
              AppSurfaceCard(
                child: PayoutHero(
                  amount: widget.walletCreditAmount,
                  newBalance: widget.newWalletBalance,
                  payoutHeld: held,
                ),
              ),
              const SizedBox(height: AppDimensions.space20),
              TripFadeSlide(
                index: 3,
                child: _TripSummaryCard(
                  trip: trip,
                  expensesTotal: widget.expensesTotal,
                  durationLabel: widget.durationLabel,
                ),
              ),
            ],
          ),
          if (!held)
            Align(
              alignment: Alignment.topCenter,
              child: ConfettiWidget(
                confettiController: _confetti,
                blastDirectionality: BlastDirectionality.explosive,
                numberOfParticles: 28,
                shouldLoop: false,
                colors: const [
                  AppColors.primary,
                  AppColors.success,
                  AppColors.brandAccent,
                ],
              ),
            ),
        ],
      ),
      bottomNavigationBar: TripActionBar(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppButton(
              label: TripsStrings.viewTripReport,
              onPressed: () {
                TripMotion.confirm();
                _openReport();
              },
            ),
            const SizedBox(height: AppDimensions.space8),
            AppButton(
              label: TripsStrings.backToTrips,
              onPressed: _backToTrips,
              variant: AppButtonVariant.text,
            ),
          ],
        ),
      ),
    );
  }
}

class _CompletionStatusHeader extends StatelessWidget {
  const _CompletionStatusHeader({required this.payoutHeld});

  final bool payoutHeld;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: 72,
          height: 72,
          decoration: BoxDecoration(
            color: payoutHeld ? AppColors.warningLight : AppColors.successLight,
            shape: BoxShape.circle,
            border: Border.all(
              color: payoutHeld ? AppColors.warningBorder : AppColors.successBorder,
            ),
          ),
          child: Icon(
            payoutHeld ? Icons.hourglass_top_rounded : Icons.check_rounded,
            size: 40,
            color: payoutHeld ? AppColors.warningText : AppColors.successText,
          ),
        ),
        const SizedBox(height: AppDimensions.space16),
        Text(
          TripsStrings.tripCompletedTitle,
          textAlign: TextAlign.center,
          style: AppTextStyles.titleLarge(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: AppDimensions.space4),
        Text(
          payoutHeld ? TripsStrings.payoutHeldTitle : TripsStrings.otpVerified,
          textAlign: TextAlign.center,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
        if (payoutHeld) ...[
          const SizedBox(height: AppDimensions.space12),
          const TripPill(
            label: TripsStrings.payoutHeldBadge,
            tone: TripPillTone.warning,
            icon: Icons.info_outline,
          ),
        ],
      ],
    );
  }
}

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