import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/entities/login_result.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/features/home/presentation/providers/onboarding_status_provider.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Temporary post-login screen that surfaces the login API payload.
class DummyLoginHomeScreen extends ConsumerWidget {
  const DummyLoginHomeScreen({super.key, required this.loginResult});

  final LoginResult loginResult;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final result = loginResult;

    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: const Text('Login response'),
        actions: [
          TextButton(
            onPressed: () => _logOut(context, ref),
            child: const Text('Log out'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        children: [
          Text(
            result.message,
            style: AppTextStyles.titleMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: AppDimensions.space16),
          _Row(label: 'Driver ID', value: result.driverId),
          _Row(label: 'Phone', value: result.phone),
          _Row(label: 'Status', value: result.status),
          _Row(
            label: 'Access token',
            value: _truncate(result.accessToken),
          ),
          _Row(
            label: 'Refresh token',
            value: _truncate(result.refreshToken),
          ),
          _Row(
            label: 'Onboarding token',
            value: result.onboardingToken == null
                ? '—'
                : _truncate(result.onboardingToken!),
          ),
          if (result.isPendingOnboarding) ...[
            const SizedBox(height: AppDimensions.space16),
            Text(
              'PENDING_ONBOARDING: onboarding token saved and status synced '
              '(same as splash).',
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
            ),
          ],
        ],
      ),
    );
  }

  Future<void> _logOut(BuildContext context, WidgetRef ref) async {
    final outcome = await AuthInjector.createLogoutDriverUseCase()();
    if (!context.mounted) return;

    await outcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (_) async {
        ref.invalidate(onboardingStatusProvider);
        if (!context.mounted) return;
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute<void>(builder: (_) => const SignInScreen()),
          (_) => false,
        );
      },
    );
  }

  String _truncate(String value) {
    if (value.length <= 28) return value;
    return '${value.substring(0, 14)}…${value.substring(value.length - 10)}';
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppDimensions.space12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: AppTextStyles.caption(color: AppColors.textMuted),
          ),
          const SizedBox(height: AppDimensions.space4),
          SelectableText(
            value.isEmpty ? '—' : value,
            style: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
          ),
        ],
      ),
    );
  }
}
