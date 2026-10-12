import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/trips/di/trips_injector.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_list_controller.dart';
import 'package:driver_app/features/trips/presentation/mappers/trip_ui_mapper.dart';
import 'package:driver_app/features/trips/presentation/models/trip_display_catalog.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_details/trip_details_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_filter_chips.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_empty_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_home_header.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_selectors.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Trips tab — list driven by [TripListController] and mutations via [TripActionsController].
class TripsScreen extends StatefulWidget {
  const TripsScreen({
    super.key,
    this.listController,
    this.actionsController,
  });

  final TripListController? listController;
  final TripActionsController? actionsController;

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> {
  bool _isOnline = true;
  TripFilter _filter = TripFilter.all;
  late final TripListController _list;
  late final TripActionsController _actions;
  late List<TripUiModel> _trips;
  final _mapper = const TripUiMapper();
  bool _bootstrapped = false;
  bool _ownsList = false;

  @override
  void initState() {
    super.initState();
    _trips = const [];
    _ownsList = widget.listController == null;
    _list = widget.listController ?? TripsInjector.tripListController();
    _actions =
        widget.actionsController ?? TripsInjector.tripActionsController();
    _list.addListener(_onListChanged);
    _loadTrips();
  }

  @override
  void dispose() {
    _list.removeListener(_onListChanged);
    if (_ownsList) {
      _list.dispose();
    }
    super.dispose();
  }

  void _onListChanged() {
    if (!mounted) return;
    setState(() {});
  }

  Future<void> _loadTrips() async {
    await _list.load();
    if (!mounted) return;
    _actions.syncDomainTrips(_list.trips);
    setState(() {
      _trips = _list.trips.map(_mapper.fromDomain).toList();
      _bootstrapped = true;
    });
  }

  List<TripUiModel> get _visibleTrips {
    final open = _trips
        .where((t) => t.status != TripUiStatus.closed)
        .toList(growable: false);

    switch (_filter) {
      case TripFilter.all:
        return open;
      case TripFilter.today:
        return open.where((t) => t.isToday).toList(growable: false);
      case TripFilter.upcoming:
        return open
            .where(
              (t) =>
                  !t.isToday &&
                  (t.status == TripUiStatus.assigned ||
                      t.status == TripUiStatus.assignedStartLocked),
            )
            .toList(growable: false);
      case TripFilter.ongoing:
        return open.where((t) => t.isOngoing).toList(growable: false);
      case TripFilter.completed:
        return const [];
    }
  }

  void _upsertTrip(TripUiModel updated) {
    setState(() {
      final index = _trips.indexWhere((t) => t.id == updated.id);
      if (index < 0) return;
      if (updated.status == TripUiStatus.closed) {
        _trips.removeAt(index);
      } else {
        _trips[index] = updated;
      }
      _list.applyRealtimeTripUpdate(
        _mapper.toDomain(updated, driverId: _actions.currentDriverId),
      );
    });
  }

  Future<void> _openDetails(TripUiModel trip) async {
    final result = await Navigator.of(context).push<TripUiModel>(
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

  Future<void> _addExpenseFromCard(TripUiModel trip) async {
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(trip: trip),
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

    final updated = trip.copy()
      ..expenses = result.expenses
      ..expensesTotal = result.totalAmount
      ..hadNoExpenses = result.hadNoExpenses;
    if (updated.expensesReady) {
      updated.status = TripUiStatus.ongoingExpensesLogged;
    }
    _upsertTrip(updated);
  }

  Future<void> _raiseConcernFromCard(TripUiModel trip) async {
    final reason = await showModalBottomSheet<ConcernReason>(
      context: context,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (context) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.all(AppDimensions.space16),
                child: Text(
                  TripsStrings.raiseConcern,
                  style: AppTextStyles.titleMedium(),
                ),
              ),
              for (final entry in TripsStrings.concernOptions)
                ListTile(
                  title: Text(entry.$1),
                  onTap: () => Navigator.pop(context, entry.$2),
                ),
            ],
          ),
        );
      },
    );
    if (!mounted || reason == null) return;

    String? description;
    if (reason == ConcernReason.other) {
      description = await _promptOtherDescription();
      if (!mounted || description == null || description.trim().isEmpty) return;
    }

    final outcome = await _actions.raiseConcern(
      trip: trip,
      reason: reason,
      description: description,
    );
    if (!mounted) return;
    outcome.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) => AppSnackBar.success(context, TripsStrings.concernSubmitted),
    );
  }

  Future<String?> _promptOtherDescription() {
    final controller = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Describe the issue'),
          content: TextField(
            controller: controller,
            autofocus: true,
            maxLines: 3,
            decoration: const InputDecoration(hintText: 'Required for Other'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, controller.text),
              child: const Text('Submit'),
            ),
          ],
        );
      },
    );
  }

  Future<void> _closeFromCard(TripUiModel trip) async {
    if (!trip.canCloseTrip) return;

    double? creditedAmount;
    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          supportPhone: TripDisplayCatalog.supportPhone,
          onVerify: (otp) async {
            final outcome = await _actions.verifyCloseOtp(
              trip: trip,
              otp: otp,
              timestamp: DateTime.now().toUtc(),
            );
            return outcome.fold(
              (_) => false,
              (close) {
                creditedAmount = close.walletCreditAmount;
                return true;
              },
            );
          },
        ),
      ),
    );
    if (!mounted || verified != true || creditedAmount == null) return;

    final closed = trip.copy()..status = TripUiStatus.closed;
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => TripCompletedScreen(
          trip: closed,
          walletCreditAmount: creditedAmount!,
        ),
      ),
    );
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
                  isOnline: _isOnline,
                  onOnlineChanged: (value) => setState(() => _isOnline = value),
                ),
                if (state is AuthUserFailure && driver == null)
                  Expanded(
                    child: _ErrorState(
                      message: state.message,
                      onRetry: () => context
                          .read<AuthUserBloc>()
                          .add(const AuthUserRefreshRequested()),
                    ),
                  )
                else ...[
                  TripFilterChips(
                    selected: _filter,
                    onSelected: (filter) => setState(() => _filter = filter),
                  ),
                  const SizedBox(height: AppDimensions.space8),
                  Expanded(child: _buildListBody()),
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

    if (_list.errorMessage != null && _trips.isEmpty) {
      return _ErrorState(
        message: _list.errorMessage!,
        onRetry: _loadTrips,
      );
    }

    final trips = _visibleTrips;
    if (trips.isEmpty) {
      return const TripsEmptyState();
    }

    final ongoing = trips.where((t) => t.isOngoing).toList();
    final today = trips.where((t) => t.isToday && !t.isOngoing).toList();
    final upcoming = trips.where((t) => !t.isToday && !t.isOngoing).toList();

    return ListView(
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
    );
  }

  Widget _cardFor(TripUiModel trip) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.space12),
      child: TripCard(
        trip: trip,
        onTap: () => _openDetails(trip),
        onRaiseConcern: () => _raiseConcernFromCard(trip),
        onAddExpense: () => _addExpenseFromCard(trip),
        onCloseTrip: () => _closeFromCard(trip),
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
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: AppDimensions.space16),
            FilledButton(onPressed: onRetry, child: const Text('Retry')),
          ],
        ),
      ),
    );
  }
}
