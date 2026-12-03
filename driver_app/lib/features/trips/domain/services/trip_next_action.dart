import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_vehicle.dart';

/// Next driver action for resume after app kill / reopen.
enum TripNextActionKind {
  startTrip,
  addExpenses,
  closeTrip,
  startLeg,
  addExpensesLeg,
  closeLeg,
  completed,
  none,
}

class TripNextAction {
  const TripNextAction({required this.kind, this.targetTripId, this.legIndex});

  final TripNextActionKind kind;

  /// Trip or leg id to pass to start/close/expense APIs.
  final String? targetTripId;
  final int? legIndex;

  bool get isVehicleChangeLeg =>
      kind == TripNextActionKind.startLeg ||
      kind == TripNextActionKind.addExpensesLeg ||
      kind == TripNextActionKind.closeLeg;
}

/// Derives the next CTA from parent + nested legs (or a flat trip).
class TripNextActionResolver {
  const TripNextActionResolver();

  TripNextAction resolve(Trip trip, {bool expensesReady = false}) {
    if (trip.isClosed) {
      return const TripNextAction(kind: TripNextActionKind.completed);
    }

    if (trip.isVehicleChangeExchange) {
      return _resolveVehicleChange(trip, expensesReady: expensesReady);
    }

    if (trip.isAssigned) {
      return TripNextAction(
        kind: TripNextActionKind.startTrip,
        targetTripId: trip.id,
      );
    }

    if (trip.isOngoing) {
      final unlocked =
          expensesReady || (trip.closureProgress?.expensesUnlocked ?? false);
      if (!unlocked) {
        return TripNextAction(
          kind: TripNextActionKind.addExpenses,
          targetTripId: trip.id,
        );
      }
      return TripNextAction(
        kind: TripNextActionKind.closeTrip,
        targetTripId: trip.id,
      );
    }

    return const TripNextAction(kind: TripNextActionKind.none);
  }

  TripNextAction _resolveVehicleChange(
    Trip trip, {
    required bool expensesReady,
  }) {
    final legs = trip.sortedLegs;
    if (legs.isEmpty) {
      return const TripNextAction(kind: TripNextActionKind.none);
    }

    final leg1 = legs.firstWhere(
      (l) => l.legIndex == 1,
      orElse: () => legs.first,
    );
    final leg2 = legs.length > 1
        ? legs.firstWhere((l) => l.legIndex == 2, orElse: () => legs.last)
        : null;

    final fromLeg1 = _actionForLeg(leg1, expensesReady: expensesReady);
    if (fromLeg1 != null) return fromLeg1;

    if (leg2 == null) {
      return const TripNextAction(kind: TripNextActionKind.none);
    }

    final fromLeg2 = _actionForLeg(leg2, expensesReady: expensesReady);
    if (fromLeg2 != null) return fromLeg2;

    return const TripNextAction(kind: TripNextActionKind.completed);
  }

  TripNextAction? _actionForLeg(TripLeg leg, {required bool expensesReady}) {
    if (leg.isAssigned) {
      return TripNextAction(
        kind: TripNextActionKind.startLeg,
        targetTripId: leg.id,
        legIndex: leg.legIndex,
      );
    }
    if (leg.isOngoing) {
      final ready = expensesReady || leg.hasExpenses;
      if (!ready) {
        return TripNextAction(
          kind: TripNextActionKind.addExpensesLeg,
          targetTripId: leg.id,
          legIndex: leg.legIndex,
        );
      }
      return TripNextAction(
        kind: TripNextActionKind.closeLeg,
        targetTripId: leg.id,
        legIndex: leg.legIndex,
      );
    }
    return null;
  }
}

extension TripVehicleChangeX on Trip {
  bool get isVehicleChangeExchange =>
      category == TripCategory.vehicleChange &&
      parentTripId == null &&
      legs.isNotEmpty;

  /// Flat Vehicle Change payload: routes live in `vehicleChangeDetails.legs`
  /// (no nested child legs), e.g. TRP-20261203-2020.
  bool get hasVehicleChangeDetails =>
      category == TripCategory.vehicleChange && vehicleChangeLegs.isNotEmpty;

  List<TripVehicleChangeLeg> get sortedVehicleChangeLegs {
    final copy = List<TripVehicleChangeLeg>.from(vehicleChangeLegs);
    copy.sort((a, b) => a.legIndex.compareTo(b.legIndex));
    return copy;
  }

  List<TripLeg> get sortedLegs {
    final copy = List<TripLeg>.from(legs);
    copy.sort((a, b) => a.legIndex.compareTo(b.legIndex));
    return copy;
  }

  TripLeg? get activeLeg {
    if (!isVehicleChangeExchange) return null;
    final action = const TripNextActionResolver().resolve(this);
    // Legs share the server trip id, so match by leg index first.
    if (action.legIndex != null) {
      for (final leg in sortedLegs) {
        if (leg.legIndex == action.legIndex) return leg;
      }
    }
    final id = action.targetTripId;
    if (id == null) return null;
    for (final leg in sortedLegs) {
      if (leg.id == id) return leg;
    }
    return null;
  }

  /// Builds a flat trip view for evidence screens against [leg].
  Trip asLegTrip(TripLeg leg) {
    return Trip(
      id: leg.id,
      code: leg.code,
      driverId: driverId,
      status: leg.status,
      scheduledAt: scheduledAt,
      pickup: leg.pickup,
      destination: leg.destination,
      pickupAddress: leg.pickupAddress,
      dropAddress: leg.dropAddress,
      company: company,
      vehicleNeeded: leg.vehicleNeeded,
      distanceKm: leg.distanceKm,
      etaMinutes: leg.etaMinutes,
      contactName: contactName,
      contactPhone: contactPhone,
      contactEmail: contactEmail,
      contactCompanyLabel: contactCompanyLabel,
      notes: notes,
      routeShortLabel: leg.routeShortLabel,
      entityType: entityType,
      // Legs use single-vehicle evidence (not legacy dual-photo VC).
      category: TripCategory.delivery,
      otpRequired: leg.otpRequired,
      startedAt: leg.startedAt,
      completedAt: leg.completedAt,
      parentTripId: id,
      legIndex: leg.legIndex,
    );
  }
}
