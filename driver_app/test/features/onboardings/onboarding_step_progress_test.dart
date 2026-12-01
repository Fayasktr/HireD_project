import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_step_progress.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('exposes step semantics and fills progress for current step',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: OnboardingStepProgress(currentStep: 5, totalSteps: 9),
        ),
      ),
    );

    expect(find.byType(StepProgressBar), findsOneWidget);
    expect(
      tester.getSemantics(find.byType(OnboardingStepProgress)),
      matchesSemantics(
        label: OnboardingStrings.stepLabel(5, 9),
        value: '5 of 9',
      ),
    );

    final bar = tester.widget<StepProgressBar>(find.byType(StepProgressBar));
    expect(bar.progress, closeTo(5 / 9, 0.0001));
  });
}
