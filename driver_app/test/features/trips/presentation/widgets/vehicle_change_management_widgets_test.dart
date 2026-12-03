import 'package:driver_app/features/trips/data/models/trip_model.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/services/trip_next_action.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_dual_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_details_bottom_bar.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_info_section.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_progress_stepper.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_route_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_type_chips.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fixtures/backend_driver_trip_payloads.dart';

Widget _wrap(Widget child) {
  return MaterialApp(
    home: Scaffold(
      body: SingleChildScrollView(child: child),
    ),
  );
}

void main() {
  testWidgets('dual route timeline shows both VC legs from API payload',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeParentAssignedPayload()).toEntity();

    await tester.pumpWidget(
      _wrap(TripDualRouteTimeline(trip: trip)),
    );
    await tester.pump();

    expect(find.text(TripsStrings.vehicleChangeLegLabel(1)), findsOneWidget);
    expect(find.text(TripsStrings.vehicleChangeLegLabel(2)), findsOneWidget);
    expect(find.text('Depot A'), findsWidgets);
    expect(find.text('Handover Point'), findsWidgets);
    expect(find.text('Depot B'), findsWidgets);
    expect(find.text('Maruti Eeco'), findsOneWidget);
    expect(find.text('Mahindra Bolero'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('flat VC payload is details-only, not a parent exchange', () {
    final trip =
        TripModel.fromJson(vehicleChangeFlatAssignedPayload()).toEntity();

    expect(trip.hasVehicleChangeDetails, isTrue);
    expect(trip.isVehicleChangeExchange, isFalse);
    expect(trip.sortedVehicleChangeLegs, hasLength(2));
    expect(
      trip.sortedVehicleChangeLegs.first.vehicle?.label,
      'Innova · KL-43-FCG-5676',
    );
    expect(
      trip.sortedVehicleChangeLegs.last.vehicle?.label,
      'Bhhujar · KL-65-BHD-9090',
    );
  });

  testWidgets('dual route timeline shows both legs of flat VC payload',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeFlatAssignedPayload()).toEntity();

    await tester.pumpWidget(_wrap(TripDualRouteTimeline(trip: trip)));
    await tester.pump();

    expect(find.text(TripsStrings.vehicleChangeLegLabel(1)), findsOneWidget);
    expect(find.text(TripsStrings.vehicleChangeLegLabel(2)), findsOneWidget);
    expect(
      find.textContaining('PRWA-51, Palathuruth'),
      findsWidgets,
    );
    expect(find.textContaining('SNRA/53, Padamughal'), findsWidgets);
    expect(find.text('Innova · KL-43-FCG-5676'), findsOneWidget);
    expect(find.text('Bhhujar · KL-65-BHD-9090'), findsOneWidget);
    expect(find.text('5.8 km · 12 min'), findsNWidgets(2));
    expect(tester.takeException(), isNull);
  });

  testWidgets('route card totals both legs of flat VC payload',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeFlatAssignedPayload()).toEntity();

    await tester.pumpWidget(_wrap(TripRouteCard(trip: trip)));
    await tester.pump();

    expect(find.text(TripsStrings.vehicleChangeLegLabel(1)), findsOneWidget);
    expect(find.text(TripsStrings.vehicleChangeLegLabel(2)), findsOneWidget);
    // 5.84 + 5.84 km across both legs, 12 + 12 min.
    expect(find.text('12 km'), findsOneWidget);
    expect(find.text('24 min'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('info section lists each flat VC leg with its vehicle',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeFlatAssignedPayload()).toEntity();

    await tester.pumpWidget(_wrap(TripInfoSection(trip: trip)));
    await tester.pump();

    expect(find.text('PRWA-51 -> SNRA/53'), findsOneWidget);
    expect(find.text('SNRA/53 -> PRWA-51'), findsOneWidget);
    expect(
      find.text('Innova · KL-43-FCG-5676 · 5.8 km · 12 min'),
      findsOneWidget,
    );
    expect(
      find.text('Bhhujar · KL-65-BHD-9090 · 5.8 km · 12 min'),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('flat VC bottom bar keeps single Start trip CTA',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeFlatAssignedPayload()).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onStartTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.startTrip), findsOneWidget);
    expect(find.text(TripsStrings.startVehicleLeg(1)), findsNothing);
  });

  test('backend legs payload: leg 2 is active after leg 1 closes', () {
    final trip = TripModel.fromJson(
      vehicleChangeBackendLegsPayload(
        status: 'ongoing',
        leg1Status: 'closed',
        leg2Status: 'assigned',
      ),
    ).toEntity();

    expect(trip.isVehicleChangeExchange, isTrue);
    // Both legs share the server trip id; the active leg is leg 2.
    expect(trip.legs.every((leg) => leg.id == trip.id), isTrue);
    expect(trip.activeLeg?.legIndex, 2);
  });

  testWidgets('bottom bar CTA: Start vehicle 2 when leg 1 is closed',
      (tester) async {
    final trip = TripModel.fromJson(
      vehicleChangeBackendLegsPayload(
        status: 'ongoing',
        leg1Status: 'closed',
        leg2Status: 'assigned',
      ),
    ).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onStartTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.startVehicleLeg(2)), findsOneWidget);
    expect(find.text(TripsStrings.startVehicleLeg(1)), findsNothing);
  });

  testWidgets('type chips show Vehicle change for VC parent', (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeParentAssignedPayload()).toEntity();

    await tester.pumpWidget(_wrap(TripTypeChips(trip: trip)));
    await tester.pump();

    expect(find.text(TripsStrings.categoryLabel(trip.category)), findsOneWidget);
  });

  testWidgets('bottom bar CTA: Start vehicle 1 for assigned VC parent',
      (tester) async {
    final trip =
        TripModel.fromJson(vehicleChangeParentAssignedPayload()).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onStartTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.startVehicleLeg(1)), findsOneWidget);
    expect(find.text(TripsStrings.startTrip), findsNothing);
  });

  testWidgets('bottom bar CTA: Log expenses for ongoing leg 1', (tester) async {
    final trip = TripModel.fromJson(
      vehicleChangeParentLeg1OngoingPayload(),
    ).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onAddExpense: () {},
          onCloseTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.expensesForVehicleLeg(1)), findsOneWidget);
    expect(find.text(TripsStrings.closeVehicleLeg(1)), findsNothing);
  });

  testWidgets('bottom bar CTA: Start vehicle 2 after leg1 closed',
      (tester) async {
    final trip = TripModel.fromJson(
      vehicleChangeParentResumeLeg2Payload(),
    ).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onStartTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.startVehicleLeg(2)), findsOneWidget);
  });

  testWidgets('progress stepper shows VC exchange steps mid-leg1',
      (tester) async {
    final trip = TripModel.fromJson(
      vehicleChangeParentLeg1OngoingPayload(leg1HasExpenses: true),
    ).toEntity();
    expect(trip.status, TripStatus.ongoing);

    await tester.pumpWidget(
      _wrap(
        SizedBox(
          width: 400,
          child: TripProgressStepper(
            trip: trip,
            expensesReady: true,
            expensesTotal: 150,
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text(TripsStrings.vehicleChangeInProgress), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg1Started), findsOneWidget);
    expect(find.text(TripsStrings.stepLeg2Started), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('flat DELIVERY bottom bar keeps Start trip label', (tester) async {
    final trip = TripModel.fromJson(deliveryAssignedPayload()).toEntity();

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: false,
          expensesReady: false,
          expensesTotal: 0,
          onStartTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.startTrip), findsOneWidget);
    expect(find.text(TripsStrings.startVehicleLeg(1)), findsNothing);
  });

  testWidgets('RETURN ongoing bottom bar shows Add expense / Close trip',
      (tester) async {
    final trip = TripModel.fromJson(returnAssignedPayload()).toEntity().copyWith(
          status: TripStatus.ongoing,
        );

    await tester.pumpWidget(
      _wrap(
        TripDetailsBottomBar(
          trip: trip,
          canCloseTrip: true,
          expensesReady: true,
          expensesTotal: 50,
          onAddExpense: () {},
          onCloseTrip: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text(TripsStrings.addExpense), findsOneWidget);
    expect(find.text(TripsStrings.closeTrip), findsOneWidget);
  });
}
