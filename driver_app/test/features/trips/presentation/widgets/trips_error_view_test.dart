import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/view_models/trips_body_state.dart';
import 'package:driver_app/features/trips/presentation/widgets/trips_list/trips_error_view.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _pump(
  WidgetTester tester, {
  required TripsErrorKind kind,
  required VoidCallback onRetry,
  VoidCallback? onGoToProfile,
  String? message,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(
        body: TripsErrorView(
          kind: kind,
          message: message,
          onRetry: onRetry,
          onGoToProfile: onGoToProfile,
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('TripsErrorView session escape', () {
    testWidgets('unauthorized shows guidance and Go to Profile',
        (tester) async {
      var retried = 0;
      var openedProfile = false;
      await _pump(
        tester,
        kind: TripsErrorKind.unauthorized,
        onRetry: () => retried++,
        onGoToProfile: () => openedProfile = true,
      );

      expect(find.text(TripsStrings.errorUnauthorizedTitle), findsOneWidget);
      expect(find.text(TripsStrings.sessionEscapeGuidance), findsOneWidget);
      expect(find.text(TripsStrings.tryAgain), findsOneWidget);
      expect(find.text(TripsStrings.goToProfile), findsOneWidget);

      await tester.tap(find.text(TripsStrings.tryAgain));
      await tester.pump();
      expect(retried, 1);

      await tester.tap(find.text(TripsStrings.goToProfile));
      await tester.pump();
      expect(openedProfile, isTrue);
    });

    testWidgets('generic server error also offers Go to Profile',
        (tester) async {
      await _pump(
        tester,
        kind: TripsErrorKind.generic,
        message: 'Trips are down',
        onRetry: () {},
        onGoToProfile: () {},
      );

      expect(find.text(TripsStrings.errorTitle), findsOneWidget);
      expect(find.text('Trips are down'), findsOneWidget);
      expect(find.text(TripsStrings.goToProfile), findsOneWidget);
    });

    testWidgets('no-internet keeps retry without forcing logout copy',
        (tester) async {
      await _pump(
        tester,
        kind: TripsErrorKind.noInternet,
        onRetry: () {},
        onGoToProfile: () {},
      );

      expect(find.text(TripsStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(TripsStrings.sessionEscapeGuidance), findsNothing);
      expect(find.text(TripsStrings.goToProfile), findsOneWidget);
      expect(find.text(TripsStrings.tryAgain), findsOneWidget);
    });
  });
}
