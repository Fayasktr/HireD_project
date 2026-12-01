import 'package:driver_app/shared/widgets/app_alert_dialog.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('AppAlertDialog', () {
    testWidgets('invokes confirm and cancel callbacks', (tester) async {
      var confirmed = false;
      var cancelled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) {
              return Scaffold(
                body: TextButton(
                  onPressed: () {
                    AppAlertDialog.show(
                      context,
                      title: 'Verify email',
                      description: 'Send a code to your inbox?',
                      confirmText: 'Send OTP',
                      cancelText: 'Change',
                      priority: AppAlertPriority.normal,
                      onConfirm: () => confirmed = true,
                      onCancel: () => cancelled = true,
                    );
                  },
                  child: const Text('Open'),
                ),
              );
            },
          ),
        ),
      );

      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();

      expect(find.text('Verify email'), findsOneWidget);
      expect(find.text('Send a code to your inbox?'), findsOneWidget);

      await tester.tap(find.text('Change'));
      await tester.pumpAndSettle();
      expect(cancelled, isTrue);
      expect(confirmed, isFalse);

      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Send OTP'));
      await tester.pumpAndSettle();
      expect(confirmed, isTrue);
    });

    testWidgets('uses critical styling actions for destructive copy',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: AppAlertDialog(
              title: 'Cancel onboarding?',
              description: 'Your progress will be cleared.',
              confirmText: 'Cancel onboarding',
              cancelText: 'Keep going',
              priority: AppAlertPriority.critical,
              onConfirm: _noop,
              onCancel: _noop,
            ),
          ),
        ),
      );

      expect(find.text('Cancel onboarding?'), findsOneWidget);
      expect(find.byIcon(Icons.error_outline_rounded), findsOneWidget);
    });
  });
}

void _noop() {}
