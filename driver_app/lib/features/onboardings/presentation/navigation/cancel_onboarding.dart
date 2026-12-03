import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/widgets/app_alert_dialog.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Confirms cancel, clears local onboarding/session flags, then opens sign-in.
///
/// Mirrors incomplete-registration logout: wipe tokens + progress flags via
/// [OnboardingLocalDataSource.clearSession], clear [AuthUserBloc], then
/// [SignInScreen] with a cleared stack.
Future<void> confirmCancelOnboarding(BuildContext context) async {
  final confirmed = await AppAlertDialog.show(
    context,
    title: OnboardingStrings.cancelOnboardingTitle,
    description: OnboardingStrings.cancelOnboardingMessage,
    cancelText: OnboardingStrings.cancelKeepGoing,
    confirmText: OnboardingStrings.cancelConfirm,
    priority: AppAlertPriority.critical,
    barrierDismissible: false,
  );

  if (confirmed != true || !context.mounted) return;

  AppMotion.confirm();
  OnboardingInjector.resetSession();
  await OnboardingInjector.createLocalDataSource().clearSession();
  if (!context.mounted) return;

  // Root [AuthUserBloc] is always provided from [main].
  context.read<AuthUserBloc>().add(const AuthUserCleared());

  Navigator.pushAndRemoveUntil(
    context,
    MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
    (_) => false,
  );
}
