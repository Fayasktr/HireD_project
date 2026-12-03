import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/discrepancy_explanation_sheet.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget wrap(Widget child) {
    return MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(body: child),
    );
  }

  testWidgets('renders title, subtitle, stats, and submit action', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrap(
        const DiscrepancyExplanationSheet(
          odometerDistanceKm: 45,
          gpsDistanceKm: 35.1,
          discrepancyPercent: 25.66,
        ),
      ),
    );

    expect(find.text(TripsStrings.discrepancyTitle), findsOneWidget);
    expect(find.text(TripsStrings.discrepancySubtitle), findsOneWidget);
    expect(
      find.text('Odometer: 45.0 km · Tracked route: 35.1 km'),
      findsOneWidget,
    );
    expect(find.textContaining('Diff'), findsNothing);
    expect(find.text(TripsStrings.submitExplanation), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('rejects short explanation and keeps sheet open', (tester) async {
    await tester.pumpWidget(
      wrap(const DiscrepancyExplanationSheet()),
    );

    await tester.enterText(find.byType(TextField), 'too short');
    await tester.tap(find.text(TripsStrings.submitExplanation));
    await tester.pump();

    expect(find.text(TripsStrings.explanationRequired), findsOneWidget);
    expect(find.byType(DiscrepancyExplanationSheet), findsOneWidget);
  });

  testWidgets('rejects whitespace-only explanation', (tester) async {
    await tester.pumpWidget(
      wrap(const DiscrepancyExplanationSheet()),
    );

    await tester.enterText(find.byType(TextField), '          ');
    await tester.tap(find.text(TripsStrings.submitExplanation));
    await tester.pump();

    expect(find.text(TripsStrings.explanationRequired), findsOneWidget);
  });

  testWidgets('show() returns trimmed explanation on valid submit', (
    tester,
  ) async {
    String? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  result = await DiscrepancyExplanationSheet.show(
                    context,
                    discrepancyPercent: 12.5,
                  );
                },
                child: const Text('open'),
              ),
            );
          },
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(find.byType(DiscrepancyExplanationSheet), findsOneWidget);

    const explanation =
        'Highway diversion near Hebbal forced a longer detour to the airport.';
    await tester.enterText(find.byType(TextField), '  $explanation  ');
    await tester.tap(find.text(TripsStrings.submitExplanation));
    await tester.pumpAndSettle();

    expect(result, explanation);
    expect(find.byType(DiscrepancyExplanationSheet), findsNothing);
  });

  testWidgets('hides stats row when distances are null', (tester) async {
    await tester.pumpWidget(
      wrap(const DiscrepancyExplanationSheet()),
    );

    expect(find.textContaining('Odometer'), findsNothing);
    expect(find.textContaining('GPS'), findsNothing);
    expect(find.textContaining('Diff'), findsNothing);
  });
}
