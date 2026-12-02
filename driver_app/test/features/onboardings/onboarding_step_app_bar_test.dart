import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_app_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('shows Cancel control and step label', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          appBar: OnboardingStepAppBar(currentStep: 2, totalSteps: 6),
          body: SizedBox.shrink(),
        ),
      ),
    );

    expect(find.byType(CancelOnboardingButton), findsOneWidget);
    expect(find.text(OnboardingStrings.cancelLabel), findsOneWidget);
    expect(find.text(OnboardingStrings.stepLabel(2, 6)), findsOneWidget);
  });
}
