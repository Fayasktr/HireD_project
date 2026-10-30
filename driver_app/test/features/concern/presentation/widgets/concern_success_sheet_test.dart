import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_success_sheet.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_support_button.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('should render Concern Sent title and review subtitle', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: ConcernSuccessSheet())),
    );

    expect(find.text(ConcernStrings.successTitle), findsOneWidget);
    expect(find.text(ConcernStrings.successSubtitle), findsOneWidget);
  });

  testWidgets('should show Done and Contact Support actions', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: ConcernSuccessSheet())),
    );

    expect(find.text(ConcernStrings.done), findsOneWidget);
    expect(find.byType(ConcernSupportButton), findsOneWidget);
    expect(find.text(ConcernStrings.contactSupport), findsOneWidget);
  });

  testWidgets('should render failure title and API message', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: ConcernSuccessSheet(
            kind: ConcernOutcomeKind.failure,
            message: 'Network unavailable',
          ),
        ),
      ),
    );

    expect(find.text(ConcernStrings.failureTitle), findsOneWidget);
    expect(find.text('Network unavailable'), findsOneWidget);
  });

  testWidgets('should pop when Done is pressed', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () {
                    showModalBottomSheet<void>(
                      context: context,
                      builder: (_) => const ConcernSuccessSheet(),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            );
          },
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.text(ConcernStrings.successTitle), findsOneWidget);

    final done = find.text(ConcernStrings.done);
    await tester.ensureVisible(done);
    await tester.tap(done);
    await tester.pumpAndSettle();
    expect(find.text(ConcernStrings.successTitle), findsNothing);
  });
}
