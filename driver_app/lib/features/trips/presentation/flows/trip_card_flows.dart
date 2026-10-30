import 'package:driver_app/features/concern/presentation/widgets/pre_trip_concern_sheet.dart';
import 'package:driver_app/features/expenses/presentation/pages/log_expenses_screen.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_actions_controller.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_completion/trip_completed_screen.dart';
import 'package:driver_app/features/trips/presentation/pages/trip_details/trip_details_screen.dart';
import 'package:driver_app/features/trips/presentation/trip_close_flow.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Navigation + action flows launched from a trip card in the list.
///
/// Owns *how* each flow runs; the screen only decides *when*. State changes
/// flow back through [onTripChanged] / [onExpensesChanged] / [onReload], so
/// this class never touches widget state or the list controller directly.
class TripCardFlows {
  const TripCardFlows({
    required this.actions,
    required this.onTripChanged,
    required this.onExpensesChanged,
    required this.onReload,
  });

  final TripActionsController actions;

  /// A trip was updated (or closed) by a flow; merge it into the list.
  final void Function(Trip trip) onTripChanged;

  /// Expenses were persisted; refresh anything derived from them.
  final VoidCallback onExpensesChanged;

  /// Reload the list from the server (e.g. after a concern is raised).
  final Future<void> Function() onReload;

  Future<void> openDetails(BuildContext context, Trip trip) async {
    final result = await Navigator.of(context).push<Trip>(
      MaterialPageRoute(
        builder: (_) => TripDetailsScreen(
          trip: trip,
          onTripUpdated: onTripChanged,
          actionsController: actions,
        ),
      ),
    );
    if (result != null) {
      onTripChanged(result);
    }
  }

  Future<void> addExpense(BuildContext context, Trip trip) async {
    final draft = actions.expenseDraftFor(trip.id);
    final result = await Navigator.of(context).push<LogExpensesResult>(
      MaterialPageRoute(
        builder: (_) => LogExpensesScreen(
          trip: trip,
          initialExpenses: draft.expenses,
          initialHadNoExpenses: draft.hadNoExpenses,
        ),
      ),
    );
    if (!context.mounted || result == null) return;

    showTripProcessingDialog(
      context,
      title: 'Saving expenses',
      subtitle: 'Updating trip expenses...',
    );

    final outcome = await actions.persistExpenses(
      trip: trip,
      expenses: result.expenses,
      hadNoExpenses: result.hadNoExpenses,
    );
    if (context.mounted) {
      Navigator.of(context, rootNavigator: true).pop();
    }
    if (!context.mounted) return;
    final failed = outcome.fold((f) => f.message, (_) => null);
    if (failed != null) {
      AppSnackBar.error(context, failed);
      return;
    }

    onExpensesChanged();
  }

  Future<void> raiseConcern(BuildContext context, Trip trip) async {
    final submitted = await PreTripConcernSheet.show(context, trip: trip);
    if (submitted && context.mounted) {
      await onReload();
    }
  }

  Future<void> closeTrip(BuildContext context, Trip trip) async {
    if (!actions.canCloseTrip(trip)) return;

    final draft = actions.expenseDraftFor(trip.id);
    final close = await runCloseTripSelfieAndOtpFlow(
      context: context,
      trip: trip,
      actions: actions,
    );
    if (!context.mounted) return;
    if (close == null) {
      if (actions.hasCloseSelfie(trip) && !trip.hasCloseSelfie) {
        onTripChanged(trip.copyWith(hasCloseSelfie: true));
      } else {
        onExpensesChanged();
      }
      return;
    }

    final closed = resolveClosedTrip(trip, close);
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
    if (!context.mounted) return;
    onTripChanged(closed);
  }
}
