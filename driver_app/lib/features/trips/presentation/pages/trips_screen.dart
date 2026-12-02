import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_inline_banner.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/core/widgets/app_state_switcher.dart';
import 'dart:async';

import 'package:driver_app/core/navigation/open_profile_tab_notification.dart';
import 'package:driver_app/core/navigation/open_shell_tab_notification.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/notifications/di/notifications_injector.dart';
import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';
import 'package:driver_app/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:driver_app/features/notifications/presentation/notifications_navigation.dart';
import 'package:driver_app/features/notifications/presentation/widgets/notifications_popover_panel.dart';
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
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_sectioned_list.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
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
    this.notificationsController,
  });

  final TripListController? listController;
  final TripActionsController? actionsController;
  final NotificationsController? notificationsController;

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> with WidgetsBindingObserver {
  TripFilter _filter = TripFilter.all;
  late final TripListController _list;
  late final TripActionsController _actions;
  late final NotificationsController _notifications;
  late final TripPushEventStore _pushEvents;
  late final TripCardFlows _flows;
  bool _bootstrapped = false;
  bool _ownsList = false;
  bool _ownsNotifications = false;
  int _lastPushRefreshRevision = 0;
  int _lastPushReceivedRevision = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _ownsList = widget.listController == null;
    _ownsNotifications = widget.notificationsController == null;
    _list = widget.listController ?? TripsInjector.tripListController();
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _notifications =
        widget.notificationsController ??
        NotificationsInjector.createController();
    _pushEvents = TripsInjector.tripPushEventStore();
    _lastPushRefreshRevision = _pushEvents.listRefreshRevision;
    _lastPushReceivedRevision = _pushEvents.pushReceivedRevision;
    _flows = TripCardFlows(
      actions: _actions,
      onTripChanged: _upsertTrip,
      onExpensesChanged: _rebuild,
      onReload: _loadTrips,
    );
    _list.addListener(_onListChanged);
    _pushEvents.addListener(_onPushEventsChanged);
    _loadTrips();
    _notifications.refresh();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _list.removeListener(_onListChanged);
    _pushEvents.removeListener(_onPushEventsChanged);
    if (_ownsList) {
      _list.dispose();
    }
    if (_ownsNotifications) {
      _notifications.dispose();
    }
    super.dispose();
  }

  void _onPushEventsChanged() {
    if (!mounted) return;
    // any push in the foreground -> re-fetch notifications instantly
    if (_pushEvents.pushReceivedRevision != _lastPushReceivedRevision) {
      _lastPushReceivedRevision = _pushEvents.pushReceivedRevision;
      _notifications.refreshForPush();
    }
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
    _notifications.refreshForPush();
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
    await Future.wait([_list.load(), authSettled]);
    if (!mounted) return;
    setState(() {
      _bootstrapped = true;
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // tab stays alive in the shell — re-fetch badge when app returns
    if (state == AppLifecycleState.resumed) {
      _notifications.refresh();
    }
  }

  // open notifications popover, anchored under the bell (web-style)
  Future<void> _openNotifications(BuildContext bellContext) async {
    // driver is looking at the list — make sure it is current
    unawaited(_notifications.refresh());
    final renderBox = bellContext.findRenderObject() as RenderBox?;
    final bellTopLeft = renderBox?.localToGlobal(Offset.zero) ?? Offset.zero;
    final bellSize = renderBox?.size ?? Size.zero;
    final screenWidth = MediaQuery.sizeOf(context).width;
    final right = (screenWidth - (bellTopLeft.dx + bellSize.width)).clamp(
      AppDimensions.screenPaddingH,
      double.infinity,
    );

    await showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
      barrierColor: Colors.transparent,
      transitionDuration: const Duration(milliseconds: 180),
      pageBuilder: (dialogContext, animation, secondaryAnimation) {
        return Stack(
          children: [
            Positioned(
              top: bellTopLeft.dy + bellSize.height + AppDimensions.space8,
              right: right,
              child: NotificationsPopoverPanel(
                controller: _notifications,
                onNotificationTap: (notification) {
                  Navigator.of(dialogContext).pop();
                  _onNotificationTap(notification);
                },
              ),
            ),
          ],
        );
      },
      transitionBuilder: (context, animation, secondaryAnimation, child) {
        final curved = CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
        );
        return FadeTransition(
          opacity: curved,
          child: ScaleTransition(
            alignment: Alignment.topRight,
            scale: Tween<double>(begin: 0.95, end: 1).animate(curved),
            child: child,
          ),
        );
      },
    );
  }

  Future<void> _onNotificationTap(DriverNotification notification) async {
    unawaited(_notifications.markAsRead(notification));

    switch (NotificationNavigation.destinationFor(notification)) {
      case NotificationDestination.trips:
        await _loadTrips();
        final tripId = notification.tripId;
        if (tripId == null || !mounted) return;
        final trip = _list.trips.where((t) => t.id == tripId).firstOrNull;
        if (trip != null && mounted) _flows.openDetails(context, trip);
      case NotificationDestination.profile:
        if (!mounted) return;
        const OpenProfileTabNotification().dispatch(context);
      case NotificationDestination.availability:
        if (!mounted) return;
        const OpenShellTabNotification('availability').dispatch(context);
      case NotificationDestination.earnings:
        if (!mounted) return;
        const OpenShellTabNotification('earnings').dispatch(context);
      case NotificationDestination.none:
        break;
    }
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
                  listenable: _notifications,
                  builder: (context, _) => TripsHomeHeader(
                    driverProfileUrl: driver?.profileImageUrl,
                    driverName: state.displayName,
                    unreadNotificationCount: _notifications.unreadCount,
                    onNotificationsPressed: _openNotifications,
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
                        onRetry: () => context.read<AuthUserBloc>().add(
                          const AuthUserRefreshRequested(),
                        ),
                      ),
                    ),
                  )
                else
                  Expanded(child: _buildListArea()),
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
            stateKey:
                body == TripsBodyState.content || body == TripsBodyState.empty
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
      hasClosureEvidence: _actions.hasClosureEvidence(trip),
      closureProgress: trip.closureProgress,
      onTap: () => _flows.openDetails(context, trip),
      onAddExpense: () => _flows.addExpense(context, trip),
      onCloseTrip: () => _flows.closeTrip(context, trip),
    );
  }
}
