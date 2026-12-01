import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/presentation/content/availability_strings.dart';
import 'package:driver_app/features/availability/presentation/widgets/availability_prompt_dialog.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  Future<AvailabilityPromptResult?> openDialog(WidgetTester tester) async {
    AvailabilityPromptResult? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  result = await AvailabilityPromptDialog.show(
                    context,
                    tomorrow: TomorrowAvailability(
                      forDate: day(2026, 11, 24),
                      status: TomorrowAvailabilityStatus.notMarked,
                    ),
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
    return result;
  }

  testWidgets('should show yes and no actions for tomorrow', (tester) async {
    await openDialog(tester);

    expect(find.text(AvailabilityStrings.promptTitle(false)), findsOneWidget);
    expect(find.text(AvailabilityStrings.promptYes), findsOneWidget);
    expect(find.text(AvailabilityStrings.promptNo), findsOneWidget);
    expect(find.byType(OutlinedButton), findsOneWidget);
    expect(find.byType(FilledButton), findsOneWidget);

    final noBox = tester.getRect(find.text(AvailabilityStrings.promptNo));
    final yesBox = tester.getRect(find.text(AvailabilityStrings.promptYes));
    expect(noBox.center.dy, closeTo(yesBox.center.dy, 1));
    expect(noBox.right, lessThan(yesBox.left));
  });

  testWidgets('should return available when Yes is tapped', (tester) async {
    AvailabilityPromptResult? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  result = await AvailabilityPromptDialog.show(
                    context,
                    tomorrow: TomorrowAvailability(
                      forDate: day(2026, 11, 24),
                      status: TomorrowAvailabilityStatus.notMarked,
                    ),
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
    await tester.tap(find.text(AvailabilityStrings.promptYes));
    await tester.pumpAndSettle();

    expect(result?.decision, AvailabilityPromptDecision.available);
    expect(result?.reason, isNull);
  });

  testWidgets('should dismiss when close is tapped without answering',
      (tester) async {
    AvailabilityPromptResult? result = const AvailabilityPromptResult(
      decision: AvailabilityPromptDecision.available,
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  result = await AvailabilityPromptDialog.show(
                    context,
                    tomorrow: TomorrowAvailability(
                      forDate: day(2026, 11, 24),
                      status: TomorrowAvailabilityStatus.notMarked,
                    ),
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
    await tester.tap(find.byKey(const Key('availability-prompt-close')));
    await tester.pumpAndSettle();

    expect(result, isNull);
  });

  testWidgets('should show optional reason field after No and submit leave',
      (tester) async {
    AvailabilityPromptResult? result;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.lightTheme,
        home: Builder(
          builder: (context) {
            return Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  result = await AvailabilityPromptDialog.show(
                    context,
                    tomorrow: TomorrowAvailability(
                      forDate: day(2026, 11, 24),
                      status: TomorrowAvailabilityStatus.notMarked,
                    ),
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
    await tester.tap(find.text(AvailabilityStrings.promptNo));
    await tester.pumpAndSettle();

    expect(find.text(AvailabilityStrings.leaveReasonLabel), findsOneWidget);
    await tester.enterText(
      find.byType(TextField),
      'Family medical appointment',
    );
    await tester.tap(find.text(AvailabilityStrings.submitLeave));
    await tester.pumpAndSettle();

    expect(result?.decision, AvailabilityPromptDecision.leave);
    expect(result?.reason, 'Family medical appointment');
  });
}
