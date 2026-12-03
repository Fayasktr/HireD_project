import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/home/presentation/content/home_strings.dart';
import 'package:driver_app/features/home/presentation/widgets/home_load_error_view.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _pump(
  WidgetTester tester, {
  required VoidCallback onRetry,
  VoidCallback? onGoToProfile,
  String message = 'Session missing. Please sign in again',
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: Scaffold(
        body: HomeLoadErrorView(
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
  group('HomeLoadErrorView', () {
    testWidgets('shows error message, session escape guidance, and Retry',
        (tester) async {
      var retried = 0;
      await _pump(tester, onRetry: () => retried++);

      expect(
        find.text('Session missing. Please sign in again'),
        findsOneWidget,
      );
      expect(find.text(HomeStrings.sessionEscapeGuidance), findsOneWidget);
      expect(find.text(HomeStrings.retry), findsOneWidget);
      expect(find.text(HomeStrings.goToProfile), findsOneWidget);

      await tester.tap(find.text(HomeStrings.retry));
      await tester.pump();
      expect(retried, 1);
    });

    testWidgets('fires Go to Profile affordance', (tester) async {
      var openedProfile = false;
      await _pump(
        tester,
        onRetry: () {},
        onGoToProfile: () => openedProfile = true,
      );

      await tester.tap(find.text(HomeStrings.goToProfile));
      await tester.pump();
      expect(openedProfile, isTrue);
    });

    testWidgets('keeps guidance for non-session server errors', (tester) async {
      await _pump(
        tester,
        message: 'Server unavailable. Please try again',
        onRetry: () {},
        onGoToProfile: () {},
      );

      expect(find.text(HomeStrings.sessionEscapeGuidance), findsOneWidget);
      expect(find.text(HomeStrings.goToProfile), findsOneWidget);
      expect(find.text(HomeStrings.retry), findsOneWidget);
    });
  });
}
