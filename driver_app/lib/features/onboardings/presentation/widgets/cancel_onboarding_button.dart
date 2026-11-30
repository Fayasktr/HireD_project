import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/navigation/cancel_onboarding.dart';
import 'package:material_ui/material_ui.dart';

/// Reusable Cancel control for every onboarding screen app bar.
///
/// Default action confirms, clears the local onboarding/session via
/// [confirmCancelOnboarding], then returns to sign-in. Pass [onPressed] only
/// in tests.
class CancelOnboardingButton extends StatelessWidget {
  const CancelOnboardingButton({super.key, this.onPressed});

  /// Override for widget tests; production leaves this null.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: () {
        AppMotion.tap();
        if (onPressed != null) {
          onPressed!();
          return;
        }
        confirmCancelOnboarding(context);
      },
      child: Text(
        OnboardingStrings.cancelLabel,
        style: AppTextStyles.bodySmall(
          color: AppColors.textSecondary,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
