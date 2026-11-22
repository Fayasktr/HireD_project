import 'package:driver_app/features/trips/domain/entities/trip_category.dart';
import 'package:driver_app/features/trips/domain/entities/trip_leg.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

TripLeg _leg({
  required int index,
  TripStatus status = TripStatus.assigned,
  bool hasExpenses = false,
}) {
  return TripLeg(
    id: 'leg-$index',
    code: 'L$index',
    legIndex: index,
    status: status,
    pickup: samplePickup,
    destination: sampleDrop,
    pickupAddress: 'Pickup $index',
    dropAddress: 'Drop $index',
    vehicleNeeded: 'Vehicle $index',
    hasExpenses: hasExpenses,
  );
}

void main() {
  const resolver = TripNextActionResolver();

  test('flat assigned trip → startTrip', () {
    final trip = sampleTrip(status: TripStatus.assigned);
    final action = resolver.resolve(trip);
    expect(action.kind, TripNextActionKind.startTrip);
    expect(action.targetTripId, trip.id);
  });

  test('VC resume after leg1 closed → start leg2', () {
    final trip = sampleTrip(
      category: TripCategory.vehicleChange,
      status: TripStatus.ongoing,
      legs: [
        _leg(index: 1, status: TripStatus.closed),
        _leg(index: 2, status: TripStatus.assigned),
      ],
    );
    final action = resolver.resolve(trip);
    expect(action.kind, TripNextActionKind.startLeg);
    expect(action.legIndex, 2);
    expect(action.targetTripId, 'leg-2');
  });

  test('VC leg1 ongoing without expenses → addExpensesLeg', () {
    final trip = sampleTrip(
      category: TripCategory.vehicleChange,
      status: TripStatus.ongoing,
      legs: [
        _leg(index: 1, status: TripStatus.ongoing),
        _leg(index: 2),
      ],
    );
    final action = resolver.resolve(trip);
    expect(action.kind, TripNextActionKind.addExpensesLeg);
    expect(action.legIndex, 1);
  });

  test('VC leg1 ongoing with expenses → closeLeg', () {
    final trip = sampleTrip(
      category: TripCategory.vehicleChange,
      status: TripStatus.ongoing,
      legs: [
        _leg(index: 1, status: TripStatus.ongoing, hasExpenses: true),
        _leg(index: 2),
      ],
    );
    final action = resolver.resolve(trip, expensesReady: true);
    expect(action.kind, TripNextActionKind.closeLeg);
    expect(action.legIndex, 1);
  });

  test('VC both legs closed → completed', () {
    final trip = sampleTrip(
      category: TripCategory.vehicleChange,
      status: TripStatus.closed,
      legs: [
        _leg(index: 1, status: TripStatus.closed),
        _leg(index: 2, status: TripStatus.closed),
      ],
    );
    final action = resolver.resolve(trip);
    expect(action.kind, TripNextActionKind.completed);
  });

  test('asLegTrip maps parent fields onto delivery evidence category', () {
    final leg = _leg(index: 1);
    final parent = sampleTrip(
      category: TripCategory.vehicleChange,
      legs: [leg, _leg(index: 2)],
    );
    final asLeg = parent.asLegTrip(leg);
    expect(asLeg.id, 'leg-1');
    expect(asLeg.parentTripId, parent.id);
    expect(asLeg.legIndex, 1);
    expect(asLeg.category, TripCategory.delivery);
  });
}
