import 'dart:async';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/support/presentation/pages/help_and_support_screen.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/services/close_trip_payout_display.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/domain/services/trip_time_formatter.dart';
import 'package:driver_app/features/trips/domain/usecases/get_driver_trips_usecase.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_push_event_store.dart';
import 'package:driver_app/features/trips/presentation/pages/evidence/trip_start_evidence_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/trip_close_flow.dart';
import 'package:driver_app/features/trips/presentation/trip_launchers.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_contact_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_map_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/ongoing_custom_checklist_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_route_card.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Trip details — map, classification, route, contact, and status actions.
class TripDetailsScreen extends StatefulWidget {
  const TripDetailsScreen({
    super.key,
    required this.trip,
    required this.onTripUpdated,
    this.actionsController,
    this.getDriverTrips,
  });

  final Trip trip;
  final ValueChanged<Trip> onTripUpdated;
  final TripActionsController? actionsController;

  /// Optional override for tests. Production uses [TripsInjector].
  final GetDriverTripsUseCase? getDriverTrips;

  @override
  State<TripDetailsScreen> createState() => _TripDetailsScreenState();
}

class _TripDetailsScreenState extends State<TripDetailsScreen> {
  static const double _contentMaxWidth = 720;

  late Trip _trip;
  late final TripActionsController _actions;
  late final TripPushEventStore _pushEvents;
  late final GetDriverTripsUseCase _getDriverTrips;
  static const _timeFormatter = TripTimeFormatter();

  Timer? _startUnlockTimer;
  bool _refreshInFlight = false;
  int _mapRefreshToken = 0;

  @override
  void initState() {
    super.initState();
    _trip = widget.trip;
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _getDriverTrips =
        widget.getDriverTrips ?? TripsInjector.getDriverTripsUseCase();
    _pushEvents = TripsInjector.tripPushEventStore();
    _pushEvents.addListener(_onPushEventsChanged);
    _scheduleStartUnlockRefresh();
  }

  @override
  void dispose() {
    _startUnlockTimer?.cancel();
    _pushEvents.removeListener(_onPushEventsChanged);
    super.dispose();
  }

  void _onPushEventsChanged() {
    if (!mounted) return;
    final notice = _pushEvents.notice;
    if (notice == null || notice.tripId != _trip.id) return;
    if (notice.reassigned) {
      AppSnackBar.info(context, notice.message);
      Navigator.of(context).pop();
      return;
    }
    setState(() {});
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

  TripExpenseDraft get _draft =>
      _actions.expenseDraftFor(_actions.actionTripId(_trip));

  bool get _expensesReady => _actions.expensesReadyFor(_trip);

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

  /// Pull-to-refresh: reload driver trips and apply the latest copy of this trip.
  Future<void> _onRefresh() async {
    if (_refreshInFlight) return;
    _refreshInFlight = true;
    try {
      final result = await _getDriverTrips();
      if (!mounted) return;

      await result.fold(
        (failure) async {
          AppSnackBar.error(
            context,
            failure.message.isNotEmpty
                ? failure.message
                : TripsStrings.staleBannerMessage,
          );
        },
        (trips) async {
          final updated = _matchOpenTrip(trips, _trip.id);
          if (updated == null) {
            AppSnackBar.info(
              context,
              TripsStrings.tripReassignedBanner(_trip.code),
            );
            Navigator.of(context).pop();
            return;
          }
          _mapRefreshToken++;
          _emit(updated);
        },
      );
    } finally {
      _refreshInFlight = false;
    }
  }

  /// Resolves the open trip from a fresh list (top-level or vehicle-change leg).
  static Trip? _matchOpenTrip(List<Trip> trips, String openTripId) {
    for (final trip in trips) {
      if (trip.id == openTripId) return trip;
      for (final leg in trip.legs) {
        if (leg.id == openTripId) return trip.asLegTrip(leg);
      }
    }
    return null;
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
    if (_trip.startLocked) {
      return;
    }

    final target = _actions.actionTrip(_trip);
    final started = await Navigator.of(context).push<Trip>(
      MaterialPageRoute(
        builder: (_) =>
            TripStartEvidenceScreen(trip: target, actionsController: _actions),
      ),
    );
    if (!mounted || started == null) return;

    TripMotion.success();
    // Dummy/API returns parent for VC legs; otherwise the started trip.
    _emit(started);
    AppSnackBar.success(context, TripsStrings.tripStarted);
  }

  static String _expenseLabelFor(String apiType) {
    return switch (apiType.toUpperCase()) {
      'FUEL' => ExpensesStrings.fuel,
      'TOLL' => ExpensesStrings.toll,
      'PARKING' => ExpensesStrings.parking,
      _ => ExpensesStrings.other,
    };
  }

  Future<void> _onAddExpense() async {
    final target = _actions.actionTrip(_trip);
    final draft = _draft;
    // Prefer the local draft; otherwise show expenses already saved on the
    // server (e.g. after an app restart) from the trip payload.
    final initialExpenses = draft.expenses.isNotEmpty
        ? draft.expenses
        : _trip.savedExpenses
              .map(
                (e) => LoggedExpense(
                  id: e.id,
                  type: _expenseLabelFor(e.type),
                  amount: e.amount,
                  note: e.description,
                  receiptPath: e.receiptPath,
                ),
              )
              .toList(growable: false);
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(
          trip: target,
          initialExpenses: initialExpenses,
          initialHadNoExpenses:
              draft.hadNoExpenses ||
              (draft.expenses.isEmpty &&
                  (_trip.closureProgress?.zeroExpensesConfirmed ?? false)),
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
      setState(() {});
      // Checklist/evidence state may have changed server-side during close.
      if (_trip.category == TripCategory.otherWorks) {
        await _onRefresh();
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

  List<Widget> _buildContentSections({required TripExpenseDraft draft}) {
    var order = 0;
    Widget section(Widget child) => TripFadeSlide(index: order++, child: child);

    return [
      section(TripDetailsHeader(trip: _trip)),
      AnimatedSize(
        duration: TripMotion.slow,
        curve: TripMotion.enter,
        alignment: Alignment.topCenter,
        child:
            (_trip.isOngoing ||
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
      // Checklist is visible before the trip starts too (read-only
      // preview); it becomes editable once ongoing.
      if (_trip.category == TripCategory.otherWorks &&
          (_trip.customChecklistConfig?.isNotEmpty ?? false)) ...[
        const SizedBox(height: AppDimensions.space16),
        section(
          OngoingCustomChecklistSection(
            trip: _trip,
            readOnly: !_trip.isOngoing,
            onSave: (item, request) async {
              final result = await _actions.saveChecklistItem(
                trip: _trip,
                item: item,
                request: request,
              );
              result.fold((_) {}, (saved) {
                if (mounted) {
                  _emit(_trip.copyWith(customChecklistItems: saved));
                }
              });
              return result;
            },
          ),
        ),
      ],
      const SizedBox(height: AppDimensions.space16),
      section(
        TripContactCard(
          name: _trip.contactName,
          companyLabel: _trip.contactCompanyLabel,
          initials: _trip.contactInitials,
          onCall: _callContact,
          phone: _trip.contactPhone,
          email: _trip.contactEmail,
        ),
      ),
      const SizedBox(height: AppDimensions.space16),
      section(TripInfoSection(trip: _trip)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
    final sections = _buildContentSections(draft: draft);
    final notice = _pushEvents.notice;
    final showEditBanner =
        notice != null && notice.tripId == _trip.id && !notice.reassigned;

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: Column(
        children: [
          Expanded(
            child: RefreshIndicator(
              color: AppColors.primary,
              onRefresh: _onRefresh,
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  TripDetailsMapHeader(
                    trip: _trip,
                    mapRefreshToken: _mapRefreshToken,
                    onBack: () => Navigator.pop(context, _trip),
                    onHelp: () {
                      Navigator.push<void>(
                        context,
                        MaterialPageRoute<void>(
                          builder: (_) => const HelpAndSupportScreen(),
                        ),
                      );
                    },
                    onOpenInMaps: _openMaps,
                  ),
                  SliverToBoxAdapter(
                    child: AppInlineBanner(
                      visible: showEditBanner,
                      message: notice?.message ?? '',
                      icon: Icons.edit_notifications_outlined,
                      actionLabel: 'Dismiss',
                      onAction: _pushEvents.clearNotice,
                    ),
                  ),
                  SliverLayoutBuilder(
                    builder: (context, constraints) {
                      final horizontal = AppDimensions.screenPaddingH;
                      final width = constraints.crossAxisExtent;
                      final sideInset =
                          width > _contentMaxWidth + (horizontal * 2)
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
          ),
          TripDetailsBottomBar(
            trip: _trip,
            canCloseTrip: _actions.canCloseTrip(_trip),
            hasCloseSelfie: _actions.hasCloseSelfie(_actions.actionTrip(_trip)),
            hasClosureEvidence: _actions.hasClosureEvidence(
              _actions.actionTrip(_trip),
            ),
            closureProgress: _trip.closureProgress,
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
