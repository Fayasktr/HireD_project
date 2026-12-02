import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/core/widgets/app_state_switcher.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/online_status/di/online_status_injector.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/flows/trip_card_flows.dart';
import 'package:driver_app/features/trips/presentation/notifications/trip_push_event_store.dart';
import 'package:driver_app/features/trips/presentation/view_models/trip_list_sections.dart';
import 'package:driver_app/features/trips/presentation/view_models/trips_body_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_empty_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_home_header.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_error_view.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_list_skeleton.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_offline_dimmed_content.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_sectioned_list.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Trips tab — list driven by [TripListController] and mutations via [TripActionsController].
///
/// The screen wires controllers to widgets. Filtering/grouping lives in
/// [TripListSections], the state to show in [TripsBodyResolver], and card
/// navigation in [TripCardFlows].
class TripsScreen extends StatefulWidget {
  const TripsScreen({
    super.key,
    this.listController,
    this.actionsController,
    this.onlineStatusController,
  });

  final TripListController? listController;
  final TripActionsController? actionsController;
  final OnlineStatusController? onlineStatusController;

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> {
  TripFilter _filter = TripFilter.all;
  late final TripListController _list;
  late final TripActionsController _actions;
  late final OnlineStatusController _onlineStatus;
  late final TripPushEventStore _pushEvents;
  late final TripCardFlows _flows;
  bool _bootstrapped = false;
  bool _ownsList = false;
  bool _ownsOnlineStatus = false;
  int _lastPushRefreshRevision = 0;

  @override
  void initState() {
    super.initState();
    _ownsList = widget.listController == null;
    _ownsOnlineStatus = widget.onlineStatusController == null;
    _list = widget.listController ?? TripsInjector.tripListController();
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _onlineStatus =
        widget.onlineStatusController ?? OnlineStatusInjector.controller();
    _pushEvents = TripsInjector.tripPushEventStore();
    _lastPushRefreshRevision = _pushEvents.listRefreshRevision;
    _flows = TripCardFlows(
      actions: _actions,
      onTripChanged: _upsertTrip,
      onExpensesChanged: _rebuild,
      onReload: _loadTrips,
    );
    _list.addListener(_onListChanged);
    _onlineStatus.addListener(_onOnlineStatusChanged);
    _pushEvents.addListener(_onPushEventsChanged);
    _loadTrips();
    _onlineStatus.load();
  }

  @override
  void dispose() {
    _list.removeListener(_onListChanged);
    _onlineStatus.removeListener(_onOnlineStatusChanged);
    _pushEvents.removeListener(_onPushEventsChanged);
    if (_ownsList) {
      _list.dispose();
    }
    if (_ownsOnlineStatus) {
      _onlineStatus.dispose();
    }
    super.dispose();
  }

  void _onPushEventsChanged() {
    if (!mounted) return;
    final revision = _pushEvents.listRefreshRevision;
    if (revision == _lastPushRefreshRevision) {
      setState(() {});
      return;
    }
    _lastPushRefreshRevision = revision;
    final notice = _pushEvents.notice;
    if (notice != null && notice.reassigned) {
      _list.applyTripRemoved(
        tripId: notice.tripId,
        currentlyViewingTripId: null,
      );
    }
    _loadTrips();
  }

  void _rebuild() {
    if (!mounted) return;
    setState(() {});
  }

  void _onListChanged() {
    // List area rebuilds via ListenableBuilder.
    if (!mounted) return;
    setState(() {});
  }

  void _onOnlineStatusChanged() {
    if (!mounted) return;
    setState(() {});
    final message = _onlineStatus.errorMessage;
    if (message != null && message.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        AppSnackBar.error(context, message);
        _onlineStatus.clearError();
      });
    }
  }

  Future<void> _loadTrips() async {
    await _list.load();
    if (!mounted) return;
    setState(() {
      _bootstrapped = true;
    });
  }

  /// Reloads trips and refreshes the authenticated driver header.
  Future<void> _onRefresh() async {
    final bloc = context.read<AuthUserBloc>();
    final authSettled = bloc.stream.firstWhere(
      (state) => state is AuthUserLoaded || state is AuthUserFailure,
    );
    bloc.add(const AuthUserRefreshRequested());
    await Future.wait([
      _list.load(),
      authSettled,
      _onlineStatus.load(),
    ]);
    if (!mounted) return;
    setState(() {
      _bootstrapped = true;
    });
  }

  Future<void> _onOnlineChanged(bool value) async {
    await _onlineStatus.setOnline(value);
  }

  Future<void> _onAuthRefresh() async {
    final bloc = context.read<AuthUserBloc>();
    final settled = bloc.stream.firstWhere(
      (state) => state is AuthUserLoaded || state is AuthUserFailure,
    );
    bloc.add(const AuthUserRefreshRequested());
    await settled;
  }

  void _upsertTrip(Trip updated) {
    if (!mounted) return;
    setState(() {
      _list.applyRealtimeTripUpdate(updated);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          buildWhen: (previous, next) =>
              previous.displayName != next.displayName ||
              previous.driverOrNull?.profileImageUrl !=
                  next.driverOrNull?.profileImageUrl ||
              previous.driverOrNull?.status != next.driverOrNull?.status ||
              (previous is AuthUserFailure) != (next is AuthUserFailure),
          builder: (context, state) {
            final driver = state.driverOrNull;

            return Column(
              children: [
                ListenableBuilder(
                  listenable: _onlineStatus,
                  builder: (context, _) => TripsHomeHeader(
                    driverProfileUrl: driver?.profileImageUrl,
                    driverName: state.displayName,
                    isOnline: _onlineStatus.isOnline,
                    onlineToggleEnabled: _onlineStatus.canToggle,
                    onOnlineChanged: _onOnlineChanged,
                  ),
                ),
                if (state is AuthUserFailure && driver == null)
                  Expanded(
                    child: AppRefreshView(
                      onRefresh: _onAuthRefresh,
                      fillViewport: true,
                      padding: const EdgeInsets.all(
                        AppDimensions.screenPaddingH,
                      ),
                      child: TripsErrorView(
                        kind: TripsErrorKind.generic,
                        title: TripsStrings.profileErrorTitle,
                        message: state.message,
                        onRetry: () => context
                            .read<AuthUserBloc>()
                            .add(const AuthUserRefreshRequested()),
                      ),
                    ),
                  )
                else
                  Expanded(
                    child: ListenableBuilder(
                      listenable: Listenable.merge([_list, _onlineStatus]),
                      builder: (context, _) {
                        return TripsOfflineDimmedContent(
                          isOffline: !_onlineStatus.isOnline,
                          child: _buildListArea(),
                        );
                      },
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildListArea() {
    final sections = TripListSections.from(_list.trips, _filter);
    final hasAnyTrips = _list.trips.isNotEmpty;
    final body = TripsBodyResolver.resolve(
      isLoading: _list.isLoading,
      bootstrapped: _bootstrapped,
      errorMessage: _list.errorMessage,
      hasAnyTrips: hasAnyTrips,
      hasVisibleTrips: !sections.isEmpty,
    );
    final showStale = TripsBodyResolver.showsStaleBanner(
      errorMessage: _list.errorMessage,
      hasAnyTrips: hasAnyTrips,
      isLoading: _list.isLoading,
    );

    return Column(
      children: [
        TripFilterChips(
          selected: _filter,
          counts: TripListSections.counts(_list.trips),
          onSelected: (filter) => setState(() => _filter = filter),
        ),
        const SizedBox(height: AppDimensions.space8),
        AppInlineBanner(
          visible: showStale,
          message: TripsStrings.staleBannerMessage,
          actionLabel: TripsStrings.staleBannerRetry,
          onAction: _loadTrips,
        ),
        ListenableBuilder(
          listenable: _pushEvents,
          builder: (context, _) {
            final notice = _pushEvents.notice;
            final showEdit = notice != null && !notice.reassigned;
            return AppInlineBanner(
              visible: showEdit,
              message: notice?.message ?? '',
              icon: Icons.edit_notifications_outlined,
              actionLabel: TripsStrings.staleBannerRetry,
              onAction: () {
                _pushEvents.clearNotice();
                _loadTrips();
              },
            );
          },
        ),
        Expanded(
          child: AppStateSwitcher(
            stateKey: body == TripsBodyState.content ||
                    body == TripsBodyState.empty
                ? '${body.name}-${_filter.name}'
                : body.name,
            child: _buildBody(body, sections),
          ),
        ),
      ],
    );
  }

  Widget _buildBody(TripsBodyState body, TripListSections sections) {
    switch (body) {
      case TripsBodyState.loading:
        return const TripsListSkeleton();
      case TripsBodyState.error:
        return AppRefreshView(
          onRefresh: _onRefresh,
          fillViewport: true,
          padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
          child: TripsErrorView(
            kind: TripsBodyResolver.errorKind(_list.lastFailure),
            message: _list.errorMessage,
            onRetry: _loadTrips,
          ),
        );
      case TripsBodyState.empty:
        return AppRefreshView(
          onRefresh: _onRefresh,
          fillViewport: true,
          child: TripsEmptyState(filter: _filter),
        );
      case TripsBodyState.content:
        return TripsSectionedList(
          sections: sections,
          onRefresh: _onRefresh,
          cardBuilder: _cardFor,
        );
    }
  }

  Widget _cardFor(Trip trip) {
    return TripCard(
      trip: trip,
      canCloseTrip: _actions.canCloseTrip(trip),
      hasCloseSelfie: _actions.hasCloseSelfie(trip),
      onTap: () => _flows.openDetails(context, trip),
      onAddExpense: () => _flows.addExpense(context, trip),
      onCloseTrip: () => _flows.closeTrip(context, trip),
    );
  }
}
