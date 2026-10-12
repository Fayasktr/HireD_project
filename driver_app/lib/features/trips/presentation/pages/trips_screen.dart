import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/home/presentation/widgets/trip_card.dart';
import 'package:driver_app/features/trips/data/trip_dummy_data.dart';
import 'package:driver_app/features/trips/data/trip_ui_models.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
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
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Trips tab — Phase 1 list with dummy cards and walkable flow.
class TripsScreen extends StatefulWidget {
  const TripsScreen({super.key});

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> {
  bool _isOnline = true;
  TripFilter _filter = TripFilter.all;
  // PHASE1-DUMMY
  late List<TripUiModel> _trips;

  @override
  void initState() {
    super.initState();
    // PHASE1-DUMMY
    _trips = TripDummyData.createInitialTrips();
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
    });
  }

  Future<void> _openDetails(TripUiModel trip) async {
    final result = await Navigator.of(context).push<TripUiModel>(
      MaterialPageRoute(
        builder: (_) => TripDetailsScreen(
          trip: trip,
          onTripUpdated: _upsertTrip,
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

    final updated = trip.copy()
      ..expenses = result.expenses
      ..expensesTotal = result.totalAmount
      ..hadNoExpenses = result.hadNoExpenses;
    if (updated.expensesReady) {
      updated.status = TripUiStatus.ongoingExpensesLogged;
    }
    _upsertTrip(updated);
  }

  Future<void> _closeFromCard(TripUiModel trip) async {
    if (!trip.canCloseTrip) return;

    final verified = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => OtpVerificationScreen(
          mode: OtpVerificationMode.tripClose,
          supportPhone: TripDummyData.supportPhone, // PHASE1-DUMMY
          onVerify: (otp) async {
            // PHASE1-DUMMY
            return otp == TripDummyData.dummyOtp;
          },
        ),
      ),
    );
    if (!mounted || verified != true) return;

    final closed = trip.copy()..status = TripUiStatus.closed;
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => TripCompletedScreen(trip: closed),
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
    final trips = _visibleTrips;
    if (trips.isEmpty) {
      return const TripsEmptyState();
    }

    final ongoing = trips.where((t) => t.isOngoing).toList();
    final today = trips
        .where((t) => t.isToday && !t.isOngoing)
        .toList();
    final upcoming = trips
        .where((t) => !t.isToday && !t.isOngoing)
        .toList();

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
        onRaiseConcern: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Raise concern — Phase 1 stub')),
          );
        },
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
