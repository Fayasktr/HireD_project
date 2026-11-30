import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_app_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('shows title, Cancel control, and step label', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          appBar: OnboardingAppBar(
            title: OnboardingStrings.uploadAppBarTitle,
            currentStep: 4,
            totalSteps: 9,
          ),
          body: SizedBox.shrink(),
        ),
      ),
    );

    expect(find.text(OnboardingStrings.uploadAppBarTitle), findsOneWidget);
    expect(find.byType(CancelOnboardingButton), findsOneWidget);
    expect(find.text(OnboardingStrings.stepLabel(4, 9)), findsOneWidget);
  });
}
