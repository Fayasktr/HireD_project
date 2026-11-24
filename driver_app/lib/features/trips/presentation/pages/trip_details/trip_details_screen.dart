import 'dart:async';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/di/concern_injector.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_by_id.dart';
import 'package:driver_app/features/concern/presentation/widgets/emergency_concern_sheet.dart';
import 'package:driver_app/features/concern/presentation/widgets/pre_trip_concern_sheet.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_latest_concern.dart';
import 'package:driver_app/features/trips/domain/services/close_trip_payout_display.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_start_evidence_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/trip_close_flow.dart';
import 'package:driver_app/features/trips/presentation/trip_launchers.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_concern_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_concern_entry_tile.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_contact_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_map_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_route_card.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Trip details — map, classification, route, contact, and status actions.
class TripDetailsScreen extends StatefulWidget {
  const TripDetailsScreen({
    super.key,
    required this.trip,
    required this.onTripUpdated,
    this.actionsController,
    this.getConcernById,
  });

  final Trip trip;
  final ValueChanged<Trip> onTripUpdated;
  final TripActionsController? actionsController;
  final GetConcernByIdUseCase? getConcernById;

  @override
  State<TripDetailsScreen> createState() => _TripDetailsScreenState();
}

class _TripDetailsScreenState extends State<TripDetailsScreen> {
  static const double _contentMaxWidth = 720;

  late Trip _trip;
  late final TripActionsController _actions;
  late final GetConcernByIdUseCase _getConcernById;
  static const _timeFormatter = TripTimeFormatter();

  Concern? _concernDetail;
  bool _loadingConcern = false;
  Timer? _startUnlockTimer;

  @override
  void initState() {
    super.initState();
    _trip = widget.trip;
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _getConcernById =
        widget.getConcernById ?? ConcernInjector.getConcernByIdUseCase();
    _scheduleStartUnlockRefresh();
    _loadConcernDetail();
  }

  @override
  void dispose() {
    _startUnlockTimer?.cancel();
    super.dispose();
  }

  /// Rebuild when the 1-hour start buffer opens so Start becomes enabled.
  void _scheduleStartUnlockRefresh() {
    _startUnlockTimer?.cancel();
    if (!_trip.isAssigned || !_trip.startLocked) return;

    final delay = _trip.startUnlockAt.difference(DateTime.now().toUtc());
    if (delay <= Duration.zero) {
      setState(() {});
      return;
    }

    _startUnlockTimer = Timer(delay + const Duration(milliseconds: 50), () {
      if (!mounted) return;
      setState(() {});
    });
  }

  Future<void> _loadConcernDetail() async {
    final concernId = _trip.latestConcern?.id.trim() ?? '';
    if (concernId.isEmpty) return;

    setState(() => _loadingConcern = true);
    final result = await _getConcernById(concernId);
    if (!mounted) return;

    result.fold(
      (_) {
        setState(() => _loadingConcern = false);
      },
      (concern) {
        final snapshot = TripLatestConcern.fromConcern(concern);
        setState(() {
          _concernDetail = concern;
          _loadingConcern = false;
          _trip = _trip.copyWith(latestConcern: snapshot);
        });
        widget.onTripUpdated(_trip);
      },
    );
  }

  TripExpenseDraft get _draft =>
      _actions.expenseDraftFor(_actions.actionTripId(_trip));

  bool get _expensesReady {
    final draft = _draft;
    if (draft.isReady) return true;
    return _trip.activeLeg?.hasExpenses ?? false;
  }

  String? get _startedAtLabel {
    final startedAt = _trip.activeLeg?.startedAt ?? _trip.startedAt;
    if (startedAt == null) return null;
    return _timeFormatter.formatForDisplay(
      startedAt,
      deviceTimeZoneOffset: DateTime.now().timeZoneOffset,
    );
  }

  void _emit(Trip updated) {
    _trip = updated;
    widget.onTripUpdated(updated);
    _scheduleStartUnlockRefresh();
    setState(() {});
  }

  Future<void> _openMaps() {
    return openTripInGoogleMaps(
      context,
      origin: _trip.pickup,
      destination: _trip.destination,
    );
  }

  Future<void> _callContact() {
    return callTripContact(context, _trip.contactPhone);
  }

  Future<void> _onStartTrip() async {
    if (_trip.startLocked || _trip.concernApproved || _trip.concernPending) {
      return;
    }

    final target = _actions.actionTrip(_trip);
    final started = await Navigator.of(context).push<Trip>(
      MaterialPageRoute(
        builder: (_) => TripStartEvidenceScreen(
          trip: target,
          actionsController: _actions,
        ),
      ),
    );
    if (!mounted || started == null) return;

    TripMotion.success();
    // Dummy/API returns parent for VC legs; otherwise the started trip.
    _emit(started);
    AppSnackBar.success(context, TripsStrings.tripStarted);
  }

  Future<void> _onAddExpense() async {
    if (_trip.concernApproved) return;
    final target = _actions.actionTrip(_trip);
    final draft = _draft;
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(
          trip: target,
          initialExpenses: draft.expenses,
          initialHadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    if (!mounted || result == null) return;

    showTripProcessingDialog(
      context,
      title: 'Saving expenses',
      subtitle: 'Updating trip expenses...',
    );

    final outcome = await _actions.persistExpenses(
      trip: target,
      expenses: result.expenses,
      hadNoExpenses: result.hadNoExpenses,
    );

    if (mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!mounted) return;
    final failed = outcome.fold((f) => f.message, (_) => null);
    if (failed != null) {
      AppSnackBar.error(context, failed);
      return;
    }

    setState(() {});
  }

  Future<void> _onCloseTrip() async {
    if (!_actions.canCloseTrip(_trip)) return;

    final target = _actions.actionTrip(_trip);
    final draft = _draft;
    final closingLegIndex = target.legIndex;
    final close = await runCloseTripSelfieAndOtpFlow(
      context: context,
      trip: target,
      actions: _actions,
    );
    if (!mounted) return;
    if (close == null) {
      if (_actions.hasCloseSelfie(target) && !target.hasCloseSelfie) {
        setState(() {});
      } else {
        setState(() {});
      }
      return;
    }

    final updated = close.trip;
    _emit(updated);

    // Leg 1 close: stay on details so driver can start Vehicle 2.
    if (_trip.isVehicleChangeExchange || updated.isVehicleChangeExchange) {
      final stillOpen = updated.legs.any((l) => !l.isClosed);
      if (stillOpen) {
        AppSnackBar.success(
          context,
          TripsStrings.closeVehicleLeg(closingLegIndex ?? 1),
        );
        return;
      }
    }

    final closed = resolveClosedTrip(updated, close);
    _emit(closed);

    final payout = CloseTripPayoutDisplay.fromClose(close);
    await Navigator.of(context).push<Object?>(
      MaterialPageRoute<Object?>(
        builder: (_) => TripCompletedScreen(
          trip: closed,
          walletCreditAmount: payout.creditedAmount,
          newWalletBalance: payout.newWalletBalance,
          payoutHeld: payout.isHeld,
          durationLabel: close.durationLabel,
          expensesTotal: draft.totalAmount,
          expenses: draft.expenses,
          hadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    // Always leave details after a successful exchange/trip close.
    if (mounted) {
      Navigator.of(context).pop(closed);
    }
  }

  Future<void> _onRaiseConcern() async {
    if (!_trip.canRaisePreTripConcern) return;
    final submitted = await PreTripConcernSheet.show(context, trip: _trip);
    if (!submitted || !mounted) return;
    setState(() {
      _trip = _trip.copyWith(
        latestConcern: TripLatestConcern.pendingReview(),
      );
      _concernDetail = null;
    });
    widget.onTripUpdated(_trip);
    await _loadConcernDetail();
  }

  Future<void> _onReportEmergency() async {
    final submitted = await EmergencyConcernSheet.show(context, trip: _trip);
    if (!submitted || !mounted) return;
    setState(() {
      _trip = _trip.copyWith(
        latestConcern: TripLatestConcern.pendingReview(
          type: ConcernType.emergency,
        ),
      );
      _concernDetail = null;
    });
    widget.onTripUpdated(_trip);
    await _loadConcernDetail();
  }

  /// Raise / emergency entry — hidden while a concern is pending or approved.
  Widget? _buildConcernEntry() {
    if (_trip.canRaisePreTripConcern) {
      return TripConcernEntryTile(
        kind: TripConcernEntryKind.preTrip,
        onPressed: _onRaiseConcern,
      );
    }
    if (_trip.concernPending || _trip.concernApproved) return null;
    if (_trip.isOngoing) {
      return TripConcernEntryTile(
        kind: TripConcernEntryKind.emergency,
        onPressed: _onReportEmergency,
      );
    }
    return null;
  }

  List<Widget> _buildContentSections({
    required TripExpenseDraft draft,
    required Widget? concernEntry,
  }) {
    var order = 0;
    Widget section(Widget child) => TripFadeSlide(index: order++, child: child);

    return [
      section(TripDetailsHeader(trip: _trip)),
      AnimatedSize(
        duration: TripMotion.slow,
        curve: TripMotion.enter,
        alignment: Alignment.topCenter,
        child: (_trip.isOngoing ||
                (_trip.isVehicleChangeExchange &&
                    _trip.legs.any((l) => !l.isAssigned)))
            ? Padding(
                padding: const EdgeInsets.only(top: AppDimensions.space16),
                child: TripProgressStepper(
                  trip: _trip,
                  expensesReady: _expensesReady,
                  expensesTotal: draft.totalAmount,
                  startedAtLabel: _startedAtLabel,
                ),
              )
            : const SizedBox(width: double.infinity),
      ),
      const SizedBox(height: AppDimensions.space16),
      section(TripRouteCard(trip: _trip)),
      const SizedBox(height: AppDimensions.space16),
      section(
        TripContactCard(
          name: _trip.contactName,
          companyLabel: _trip.contactCompanyLabel,
          initials: _trip.contactInitials,
          onCall: _callContact,
        ),
      ),
      const SizedBox(height: AppDimensions.space16),
      section(TripInfoSection(trip: _trip)),
      if (_trip.latestConcern != null) ...[
        const SizedBox(height: AppDimensions.space16),
        TripConcernCard.fromLatest(
          latest: _trip.latestConcern!,
          detail: _concernDetail,
          isLoading: _loadingConcern,
        ),
      ],
      if (concernEntry != null) ...[
        const SizedBox(height: AppDimensions.space16),
        section(concernEntry),
      ],
    ];
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
    final concernEntry = _buildConcernEntry();
    final sections = _buildContentSections(
      draft: draft,
      concernEntry: concernEntry,
    );

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: Column(
        children: [
          Expanded(
            child: CustomScrollView(
              slivers: [
                TripDetailsMapHeader(
                  trip: _trip,
                  onBack: () => Navigator.pop(context, _trip),
                  onHelp: () => callTripContact(context, _trip.contactPhone),
                  onOpenInMaps: _openMaps,
                ),
                SliverLayoutBuilder(
                  builder: (context, constraints) {
                    final horizontal = AppDimensions.screenPaddingH;
                    final width = constraints.crossAxisExtent;
                    final sideInset = width > _contentMaxWidth + (horizontal * 2)
                        ? (width - _contentMaxWidth) / 2
                        : horizontal;

                    return SliverPadding(
                      padding: EdgeInsets.fromLTRB(
                        sideInset,
                        AppDimensions.space4,
                        sideInset,
                        AppDimensions.space24,
                      ),
                      sliver: SliverList(
                        delegate: SliverChildListDelegate(sections),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          TripDetailsBottomBar(
            trip: _trip,
            canCloseTrip: _actions.canCloseTrip(_trip),
            hasCloseSelfie: _actions.hasCloseSelfie(_actions.actionTrip(_trip)),
            expensesReady: _expensesReady,
            expensesTotal: draft.totalAmount,
            onStartTrip: _onStartTrip,
            onAddExpense: _onAddExpense,
            onCloseTrip: _onCloseTrip,
          ),
        ],
      ),
    );
  }
}
