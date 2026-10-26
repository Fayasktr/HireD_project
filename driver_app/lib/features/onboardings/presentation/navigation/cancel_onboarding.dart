import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Confirms cancel, clears local onboarding/session flags, then opens sign-in.
Future<void> confirmCancelOnboarding(BuildContext context) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (dialogContext) {
      return AlertDialog(
        title: const Text(OnboardingStrings.cancelOnboardingTitle),
        content: const Text(OnboardingStrings.cancelOnboardingMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text(OnboardingStrings.cancelKeepGoing),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            style: TextButton.styleFrom(foregroundColor: AppColors.error),
            child: const Text(OnboardingStrings.cancelConfirm),
          ),
        ],
      );
    },
  );

  if (confirmed != true || !context.mounted) return;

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
