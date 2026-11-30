import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/trips/domain/validators/trip_otp_validator.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

/// Widget-level check that Verify stays disabled until OTP is 6 digits (rule 12).
///
/// Uses [TripOtpValidator] for the enablement rule that Phase 3 will wire into
/// the shared OTP screen for trip close. Until then this documents the contract.
void main() {
  const validator = TripOtpValidator();

  testWidgets(
    'should keep Verify disabled when OTP has fewer than 6 digits',
    (tester) async {
      var verified = false;

      await tester.pumpWidget(
        MaterialApp(
          home: OtpVerificationScreen(
            mode: OtpVerificationMode.tripClose,
            supportPhone: '+919999999999',
            onVerify: (otp) async {
              if (!validator.canSubmit(otp)) return false;
              verified = true;
              return true;
            },
          ),
        ),
      );

      // Phase 2: validator throws — this test fails until Phase 3 implements it.
      final canSubmit = validator.canSubmit('123');
      expect(canSubmit, isFalse);

      final bar = tester.widget<PrimaryBottomBar>(
        find.byType(PrimaryBottomBar),
      );
      expect(bar.enabled, isFalse);
      expect(verified, isFalse);
      expect(AppDimensions.otpLength, 6);
    },
  );
}
