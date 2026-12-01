import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_loader.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_motion.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_route_timeline.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_surface_card.dart';
import 'package:driver_app/features/trips/presentation/widgets/trip_details/trip_status_badge.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

  group('TripPill', () {
    testWidgets('should render its label and icon', (tester) async {
      await tester.pumpWidget(
        wrap(const TripPill(label: '12 km', icon: Icons.straighten_rounded)),
      );

      expect(find.text('12 km'), findsOneWidget);
      expect(find.byIcon(Icons.straighten_rounded), findsOneWidget);
    });
  });

  group('TripStatusBadge', () {
    testWidgets('should show the label for each status', (tester) async {
      for (final (status, label) in [
        (TripStatus.assigned, 'ASSIGNED'),
        (TripStatus.ongoing, 'ONGOING'),
        (TripStatus.closed, 'CLOSED'),
      ]) {
        await tester.pumpWidget(wrap(TripStatusBadge(status: status)));
        await tester.pumpAndSettle();
        expect(find.text(label), findsOneWidget);
      }
    });

    testWidgets('should cross-fade to the new status', (tester) async {
      await tester.pumpWidget(
        wrap(const TripStatusBadge(status: TripStatus.assigned)),
      );
      await tester.pumpWidget(
        wrap(const TripStatusBadge(status: TripStatus.ongoing)),
      );
      await tester.pumpAndSettle();

      expect(find.text('ASSIGNED'), findsNothing);
      expect(find.text('ONGOING'), findsOneWidget);
    });
  });

  group('TripRouteTimeline', () {
    testWidgets('should show addresses, labels and captions', (tester) async {
      await tester.pumpWidget(
        wrap(
          const TripRouteTimeline(
            pickup: 'Marine Drive',
            drop: 'Airport',
            pickupCaption: 'Started 10:34',
            dropCaption: 'Closed 11:20',
          ),
        ),
      );

      expect(find.text('Marine Drive'), findsOneWidget);
      expect(find.text('Airport'), findsOneWidget);
      expect(find.text(TripsStrings.pickupLabel), findsOneWidget);
      expect(find.text(TripsStrings.dropLabel), findsOneWidget);
      expect(find.text('Started 10:34'), findsOneWidget);
      expect(find.text('Closed 11:20'), findsOneWidget);
    });

    testWidgets('should hide labels when showLabels is false', (tester) async {
      await tester.pumpWidget(
        wrap(
          const TripRouteTimeline(
            pickup: 'A',
            drop: 'B',
            showLabels: false,
            compact: true,
          ),
        ),
      );

      expect(find.text(TripsStrings.pickupLabel), findsNothing);
      expect(find.text(TripsStrings.dropLabel), findsNothing);
    });
  });

  group('TripSurfaceCard', () {
    testWidgets('should invoke onTap when tapped', (tester) async {
      var taps = 0;
      await tester.pumpWidget(
        wrap(
          TripSurfaceCard(
            onTap: () => taps++,
            child: const Text('card'),
          ),
        ),
      );

      await tester.tap(find.text('card'));
      expect(taps, 1);
    });
  });

  group('TripProcessingPanel', () {
    testWidgets('should show title, subtitle and every step state', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(
          const TripProcessingPanel(
            title: 'Starting your trip...',
            subtitle: 'This only takes a moment.',
            steps: [
              TripProcessStep('Selfie uploaded', TripStepState.done),
              TripProcessStep('Checking your location', TripStepState.active),
              TripProcessStep('Starting trip', TripStepState.pending),
            ],
          ),
        ),
      );

      expect(find.text('Starting your trip...'), findsOneWidget);
      expect(find.text('This only takes a moment.'), findsOneWidget);
      expect(find.text(TripsStrings.done), findsOneWidget);
      expect(find.text(TripsStrings.inProgress), findsOneWidget);
      expect(find.text(TripsStrings.pending), findsOneWidget);
      // One ring in the loader, one inline spinner on the active step.
      expect(find.byType(CircularProgressIndicator), findsNWidgets(2));
    });

    testWidgets('should move a step from active to done with animation', (
      tester,
    ) async {
      Widget panel(TripStepState state) => wrap(
        TripProcessingPanel(
          title: 't',
          steps: [TripProcessStep('Step', state)],
        ),
      );

      await tester.pumpWidget(panel(TripStepState.active));
      expect(find.text(TripsStrings.inProgress), findsOneWidget);

      await tester.pumpWidget(panel(TripStepState.done));
      await tester.pump(TripMotion.slow);

      expect(find.text(TripsStrings.done), findsOneWidget);
      expect(find.byIcon(Icons.check_circle_rounded), findsOneWidget);
    });
  });

  group('showTripProcessingDialog', () {
    testWidgets('should show the shared loader and be dismissible by pop', (
      tester,
    ) async {
      late BuildContext captured;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              captured = context;
              return const Scaffold();
            },
          ),
        ),
      );

      showTripProcessingDialog(
        captured,
        title: TripsStrings.closeSelfieUploading,
        subtitle: TripsStrings.closeProcessingSubtitle,
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text(TripsStrings.closeSelfieUploading), findsOneWidget);
      expect(find.byType(TripLoader), findsOneWidget);

      Navigator.of(captured, rootNavigator: true).pop();
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text(TripsStrings.closeSelfieUploading), findsNothing);
    });
  });

  group('TripFadeSlide', () {
    testWidgets('should reveal its child once the animation completes', (
      tester,
    ) async {
      await tester.pumpWidget(
        wrap(const TripFadeSlide(index: 2, child: Text('hello'))),
      );
      await tester.pump(const Duration(seconds: 1));

      final fade = tester.widget<FadeTransition>(
        find.descendant(
          of: find.byType(TripFadeSlide),
          matching: find.byType(FadeTransition),
        ),
      );
      expect(fade.opacity.value, 1);
      expect(find.text('hello'), findsOneWidget);
    });
  });

  group('TripCountUpText', () {
    testWidgets('should count up to the final amount', (tester) async {
      await tester.pumpWidget(
        wrap(
          const TripCountUpText(value: 855, style: TextStyle(fontSize: 20)),
        ),
      );
      expect(find.text('₹855'), findsNothing);

      await tester.pump(const Duration(seconds: 2));
      expect(find.text('₹855'), findsOneWidget);
    });
  });
}
