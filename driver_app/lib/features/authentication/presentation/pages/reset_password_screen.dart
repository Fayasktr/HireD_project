import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/reset_password_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Sets a new password using the in-memory [resetToken] from OTP verification.
class ResetPasswordScreen extends StatefulWidget {
  const ResetPasswordScreen({
    super.key,
    required this.resetToken,
  });

  /// Short-lived JWT from verify-password-reset-otp. Memory only — not persisted.
  final String resetToken;

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  late final ResetPasswordUseCase _resetPasswordUseCase;

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  bool _isSubmitting = false;

  bool get _isFormFilled =>
      _passwordController.text.length >= 8 &&
      _confirmPasswordController.text.isNotEmpty;

  @override
  void initState() {
    super.initState();
    _resetPasswordUseCase = AuthInjector.createResetPasswordUseCase();
  }

  @override
  void dispose() {
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _onResetPassword() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;

    FocusScope.of(context).unfocus();
    setState(() => _isSubmitting = true);

    final outcome = await _resetPasswordUseCase(
      resetToken: widget.resetToken,
      newPassword: _passwordController.text,
    );

    if (!mounted) return;
    setState(() => _isSubmitting = false);

    await outcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
        // Expired/invalid reset token — return to OTP to request a new one.
        if (failure is UnauthorizedFailure) {
          _passwordController.clear();
          _confirmPasswordController.clear();
          Navigator.pop(context);
          return;
        }
        // Suspended — stop recovery.
        if (failure.message.toLowerCase().contains('suspend')) {
          _passwordController.clear();
          _confirmPasswordController.clear();
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute<void>(
              builder: (_) => const SignInScreen(),
            ),
            (_) => false,
          );
        }
      },
      (result) async {
        _passwordController.clear();
        _confirmPasswordController.clear();
        context.read<AuthUserBloc>().add(const AuthUserCleared());
        AppSnackBar.success(context, result.message);
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute<void>(
            builder: (_) => const SignInScreen(),
          ),
          (_) => false,
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        leading: IconButton(
          onPressed: () => Navigator.maybePop(context),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: AppDimensions.iconSm,
            color: AppColors.textPrimary,
          ),
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.screenPaddingTop,
                AppDimensions.screenPaddingH,
                AppDimensions.screenPaddingBottom,
              ),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Set new password',
                      style: AppTextStyles.titleLarge(),
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      'Choose a new password for your HireD account.',
                      style: AppTextStyles.bodyMedium(),
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: 'New password',
                      helperText: 'At least 8 characters',
                      child: AppTextField(
                        controller: _passwordController,
                        hintText: 'Create a password',
                        prefixIcon: Icons.lock_outline_rounded,
                        obscureText: _obscurePassword,
                        textInputAction: TextInputAction.next,
                        validator: Validator.validatePassword,
                        suffixIcon: _VisibilityToggle(
                          obscure: _obscurePassword,
                          onPressed: () => setState(
                            () => _obscurePassword = !_obscurePassword,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: 'Confirm password',
                      child: AppTextField(
                        controller: _confirmPasswordController,
                        hintText: 'Re-enter your password',
                        prefixIcon: Icons.lock_outline_rounded,
                        obscureText: _obscureConfirmPassword,
                        textInputAction: TextInputAction.done,
                        validator: (value) {
                          final passwordError =
                              Validator.validatePassword(value);
                          if (passwordError != null) return passwordError;
                          if (value != _passwordController.text) {
                            return 'Passwords do not match';
                          }
                          return null;
                        },
                        suffixIcon: _VisibilityToggle(
                          obscure: _obscureConfirmPassword,
                          onPressed: () => setState(
                            () => _obscureConfirmPassword =
                                !_obscureConfirmPassword,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          ListenableBuilder(
            listenable: Listenable.merge([
              _passwordController,
              _confirmPasswordController,
            ]),
            builder: (context, _) => PrimaryBottomBar(
              label: 'Reset password',
              enabled: _isFormFilled,
              isLoading: _isSubmitting,
              onPressed: _onResetPassword,
            ),
          ),
        ],
      ),
    );
  }
}

class _VisibilityToggle extends StatelessWidget {
  const _VisibilityToggle({
    required this.obscure,
    required this.onPressed,
  });

  final bool obscure;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: onPressed,
      icon: Icon(
        obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined,
        size: AppDimensions.iconSm,
        color: AppColors.textMuted,
      ),
    );
  }
}
