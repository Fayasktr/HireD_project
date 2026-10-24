import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_refresh_view.dart';
import 'package:driver_app/features/concern/presentation/widgets/pre_trip_concern_sheet.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/online_status/di/online_status_injector.dart';
import 'package:driver_app/features/online_status/presentation/controllers/online_status_controller.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_details/trip_details_screen.dart';
import 'package:driver_app/features/trips/presentation/trip_close_flow.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_empty_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_home_header.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Trips tab — list driven by [TripListController] and mutations via [TripActionsController].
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
  bool _bootstrapped = false;
  bool _ownsList = false;
  bool _ownsOnlineStatus = false;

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
    _list.addListener(_onListChanged);
    _onlineStatus.addListener(_onOnlineStatusChanged);
    _loadTrips();
    _onlineStatus.load();
  }

  @override
  void dispose() {
    _list.removeListener(_onListChanged);
    _onlineStatus.removeListener(_onOnlineStatusChanged);
    if (_ownsList) {
      _list.dispose();
    }
    if (_ownsOnlineStatus) {
      _onlineStatus.dispose();
    }
    super.dispose();
  }

  void _onListChanged() {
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

  List<Trip> get _visibleTrips {
    final open = _list.trips
        .where((t) => t.status != TripStatus.closed)
        .toList(growable: false);

    switch (_filter) {
      case TripFilter.all:
        return open;
      case TripFilter.today:
        return open.where((t) => t.isToday).toList(growable: false);
      case TripFilter.upcoming:
        return open
            .where((t) => !t.isToday && t.status == TripStatus.assigned)
            .toList(growable: false);
      case TripFilter.ongoing:
        return open.where((t) => t.isOngoing).toList(growable: false);
      case TripFilter.completed:
        return const [];
    }
  }

  void _upsertTrip(Trip updated) {
    setState(() {
      _list.applyRealtimeTripUpdate(updated);
    });
  }

  Future<void> _openDetails(Trip trip) async {
    final result = await Navigator.of(context).push<Trip>(
      MaterialPageRoute(
        builder: (_) => TripDetailsScreen(
          trip: trip,
          onTripUpdated: _upsertTrip,
          actionsController: _actions,
        ),
      ),
    );
    if (result != null) {
      _upsertTrip(result);
    }
  }

  Future<void> _addExpenseFromCard(Trip trip) async {
    final draft = _actions.expenseDraftFor(trip.id);
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(
          trip: trip,
          initialExpenses: draft.expenses,
          initialHadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    if (!mounted || result == null) return;

    final outcome = await _actions.persistExpenses(
      trip: trip,
      expenses: result.expenses,
      hadNoExpenses: result.hadNoExpenses,
    );
    if (!mounted) return;
    final failed = outcome.fold((f) => f.message, (_) => null);
    if (failed != null) {
      AppSnackBar.error(context, failed);
      return;
    }

    setState(() {});
  }

  Future<void> _raiseConcernFromCard(Trip trip) async {
    final submitted = await PreTripConcernSheet.show(context, trip: trip);
    if (submitted && mounted) {
      await _loadTrips();
    }
  }

  Future<void> _closeFromCard(Trip trip) async {
    if (!_actions.canCloseTrip(trip)) return;

    final draft = _actions.expenseDraftFor(trip.id);
    final close = await runCloseTripSelfieAndOtpFlow(
      context: context,
      trip: trip,
      actions: _actions,
    );
    if (!mounted || close == null) return;

    final closed = close.trip.status == TripStatus.closed
        ? close.trip
        : trip.copyWith(
            status: TripStatus.closed,
            walletCreditAmount: close.walletCreditAmount,
            completedAt: DateTime.now().toUtc(),
          );
    await Navigator.of(context).push<Object?>(
      MaterialPageRoute<Object?>(
        builder: (_) => TripCompletedScreen(
          trip: closed,
          walletCreditAmount: close.walletCreditAmount,
          newWalletBalance: close.newWalletBalance,
          durationLabel: close.durationLabel,
          expensesTotal: draft.totalAmount,
          expenses: draft.expenses,
          hadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    if (!mounted) return;
    _upsertTrip(closed);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      body: SafeArea(
        child: BlocBuilder<AuthUserBloc, AuthUserState>(
          builder: (context, state) {
            final driver = state.driverOrNull;

            return Column(
              children: [
                TripsHomeHeader(
                  driverName: state.displayName,
                  isOnline: _onlineStatus.isOnline,
                  onlineToggleEnabled: _onlineStatus.canToggle,
                  onOnlineChanged: _onOnlineChanged,
                ),
                if (state is AuthUserFailure && driver == null)
                  Expanded(
                    child: AppRefreshView(
                      onRefresh: _onAuthRefresh,
                      fillViewport: true,
                      padding: const EdgeInsets.all(
                        AppDimensions.screenPaddingH,
                      ),
                      child: _ErrorState(
                        message: state.message,
                        onRetry: () => context
                            .read<AuthUserBloc>()
                            .add(const AuthUserRefreshRequested()),
                      ),
                    ),
                  )
                else ...[
                  // Keep greeting + Online toggle sharp; dim trip list when offline.
                  Expanded(
                    child: _OfflineDimmedContent(
                      isOffline: !_onlineStatus.isOnline,
                      child: Column(
                        children: [
                          TripFilterChips(
                            selected: _filter,
                            onSelected: (filter) =>
                                setState(() => _filter = filter),
                          ),
                          const SizedBox(height: AppDimensions.space8),
                          Expanded(child: _buildListBody()),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildListBody() {
    if (_list.isLoading && !_bootstrapped) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_list.errorMessage != null && _list.trips.isEmpty) {
      return AppRefreshView(
        onRefresh: _onRefresh,
        fillViewport: true,
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: _ErrorState(
          message: _list.errorMessage!,
          onRetry: _loadTrips,
        ),
      );
    }

    final trips = _visibleTrips;
    if (trips.isEmpty) {
      return AppRefreshView(
        onRefresh: _onRefresh,
        fillViewport: true,
        child: const TripsEmptyState(),
      );
    }

    final ongoing = trips.where((t) => t.isOngoing).toList();
    final today = trips.where((t) => t.isToday && !t.isOngoing).toList();
    final upcoming = trips.where((t) => !t.isToday && !t.isOngoing).toList();

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: _onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.screenPaddingH,
          0,
          AppDimensions.screenPaddingH,
          AppDimensions.space24,
        ),
        children: [
          if (ongoing.isNotEmpty) ...[
            _SectionTitle(TripsStrings.currentTrip),
            ...ongoing.map(_cardFor),
          ],
          if (today.isNotEmpty) ...[
            _SectionTitle(TripsStrings.todaySection),
            ...today.map(_cardFor),
          ],
          if (upcoming.isNotEmpty) ...[
            _SectionTitle(TripsStrings.upcomingSection),
            ...upcoming.map(_cardFor),
          ],
        ],
      ),
    );
  }

  Widget _cardFor(Trip trip) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.space12),
      child: TripCard(
        trip: trip,
        canCloseTrip: _actions.canCloseTrip(trip),
        onTap: () => _openDetails(trip),
        onRaiseConcern: () => _raiseConcernFromCard(trip),
        onAddExpense: () => _addExpenseFromCard(trip),
        onCloseTrip: () => _closeFromCard(trip),
      ),
    );
  }
}

/// Softly dims the trip filters + list while offline; header stays sharp.
class _OfflineDimmedContent extends StatelessWidget {
  const _OfflineDimmedContent({
    required this.isOffline,
    required this.child,
  });

  final bool isOffline;
  final Widget child;

  static const List<double> _grayscale = <double>[
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0, 0, 0, 1, 0,
  ];

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        AbsorbPointer(
          absorbing: isOffline,
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeInOut,
            opacity: isOffline ? 0.45 : 1,
            child: ColorFiltered(
              colorFilter: isOffline
                  ? const ColorFilter.matrix(_grayscale)
                  : const ColorFilter.mode(Colors.transparent, BlendMode.dst),
              child: child,
            ),
          ),
        ),
        IgnorePointer(
          ignoring: !isOffline,
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeInOut,
            opacity: isOffline ? 1 : 0,
            child: const _OfflineStatusOverlay(),
          ),
        ),
      ],
    );
  }
}

class _OfflineStatusOverlay extends StatelessWidget {
  const _OfflineStatusOverlay();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(color: AppColors.borderBrand),
            boxShadow: [
              BoxShadow(
                color: AppColors.primary.withValues(alpha: 0.12),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.space20,
              AppDimensions.space24,
              AppDimensions.space20,
              AppDimensions.space24,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  TripsStrings.offlineOverlayTitle,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.titleMedium(
                    color: AppColors.primaryDark,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  TripsStrings.offlineOverlayBody,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppDimensions.space16),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: AppColors.brandLight,
                    borderRadius:
                        BorderRadius.circular(AppDimensions.radiusMd),
                    border: Border.all(color: AppColors.borderBrand),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppDimensions.space12,
                      vertical: AppDimensions.space12,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.toggle_on_rounded,
                          color: AppColors.primary,
                          size: 28,
                        ),
                        const SizedBox(width: AppDimensions.space8),
                        Expanded(
                          child: Text(
                            TripsStrings.offlineOverlayHint,
                            style: AppTextStyles.bodySmall(
                              color: AppColors.textPrimary,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(
        top: AppDimensions.space8,
        bottom: AppDimensions.space8,
      ),
      child: Text(
        label,
        style: AppTextStyles.titleSmall(color: AppColors.textSecondary),
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: AppDimensions.space16),
          FilledButton(onPressed: onRetry, child: const Text('Retry')),
        ],
      ),
    );
  }
}
