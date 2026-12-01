import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('renders Cancel and invokes onPressed when provided',
      (tester) async {
    var pressed = false;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CancelOnboardingButton(onPressed: () => pressed = true),
        ),
      ),
    );

    expect(find.text(OnboardingStrings.cancelLabel), findsOneWidget);
    await tester.tap(find.byType(CancelOnboardingButton));
    await tester.pump();
    expect(pressed, isTrue);
  });

  testWidgets('default onPressed opens cancel confirmation dialog',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CancelOnboardingButton(),
        ),
      ),
    );

    await tester.tap(find.byType(CancelOnboardingButton));
    await tester.pumpAndSettle();

    expect(find.text(OnboardingStrings.cancelOnboardingTitle), findsOneWidget);
    expect(
      find.text(OnboardingStrings.cancelOnboardingMessage),
      findsOneWidget,
    );

    await tester.tap(find.text(OnboardingStrings.cancelKeepGoing));
    await tester.pumpAndSettle();

    expect(find.text(OnboardingStrings.cancelOnboardingTitle), findsNothing);
  });
}
