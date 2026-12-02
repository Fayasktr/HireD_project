import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/presentation/pages/phone_verification_screen.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _pumpPhoneVerification(
  WidgetTester tester, {
  bool showCancelOnboarding = true,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: PhoneVerificationScreen(
        phoneNumber: '+919876543210',
        name: 'Arjun',
        email: 'arjun@example.com',
        password: 'Secret1!',
        showCancelOnboarding: showCancelOnboarding,
        resendCooldownSeconds: 60,
      ),
    ),
  );
  await tester.pump();
}

void main() {
  testWidgets(
    'shows Cancel onboarding control for signup OTP by default',
    (tester) async {
      await _pumpPhoneVerification(tester);

      expect(tester.takeException(), isNull);
      expect(find.byType(CancelOnboardingButton), findsOneWidget);
      expect(find.text(OnboardingStrings.cancelLabel), findsOneWidget);
      expect(
        find.text(
          OnboardingStrings.stepLabel(1, AppDimensions.onboardingTotalSteps),
        ),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'hides Cancel when showCancelOnboarding is false',
    (tester) async {
      await _pumpPhoneVerification(tester, showCancelOnboarding: false);

      expect(tester.takeException(), isNull);
      expect(find.byType(CancelOnboardingButton), findsNothing);
      expect(find.text(OnboardingStrings.cancelLabel), findsNothing);
    },
  );

  testWidgets(
    'Cancel opens the shared onboarding confirmation dialog',
    (tester) async {
      await _pumpPhoneVerification(tester);

      // Avoid pumpAndSettle — the OTP resend Timer.periodic never goes idle.
      await tester.tap(find.byType(CancelOnboardingButton));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text(OnboardingStrings.cancelOnboardingTitle), findsOneWidget);
      expect(
        find.text(OnboardingStrings.cancelOnboardingMessage),
        findsOneWidget,
      );

      await tester.tap(find.text(OnboardingStrings.cancelKeepGoing));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text(OnboardingStrings.cancelOnboardingTitle), findsNothing);
      expect(find.byType(PhoneVerificationScreen), findsOneWidget);
    },
  );
}
