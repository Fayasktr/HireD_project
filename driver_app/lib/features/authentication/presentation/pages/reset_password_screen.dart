import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/reset_password_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/otp_input_row.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

class ResetPasswordScreen extends StatefulWidget {
  const ResetPasswordScreen({super.key, required this.phone});
  final String phone;

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _otpController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  late final ResetPasswordUseCase _resetPassword;
  bool _isSubmitting = false;
  bool _obscurePassword = true;

  bool get _canSubmit => _otpController.text.length == AppDimensions.otpLength && _passwordController.text.length >= 8 && _passwordController.text == _confirmPasswordController.text;

  @override
  void initState() {
    super.initState();
    _resetPassword = AuthInjector.createResetPasswordUseCase();
    for (final controller in [_otpController, _passwordController, _confirmPasswordController]) {
      controller.addListener(() => setState(() {}));
    }
  }

  @override
  void dispose() {
    _otpController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || !_canSubmit || _isSubmitting) return;
    setState(() => _isSubmitting = true);
    final outcome = await _resetPassword(phone: widget.phone, otp: _otpController.text, newPassword: _passwordController.text);
    if (!mounted) return;
    setState(() => _isSubmitting = false);
    outcome.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) {
        AppSnackBar.success(context, 'Password reset successfully. Please log in.');
        Navigator.pushAndRemoveUntil(context, MaterialPageRoute<void>(builder: (_) => const SignInScreen()), (_) => false);
      },
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: Column(children: [
      Expanded(child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: Form(key: _formKey, child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Create a new password', style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: AppDimensions.space8),
          Text('Enter the code sent to ${widget.phone} and choose a new password.'),
          const SizedBox(height: AppDimensions.space24),
          OtpInputRow(controller: _otpController),
          const SizedBox(height: AppDimensions.space24),
          LabeledField(label: 'New password', child: AppTextField(controller: _passwordController, hintText: 'At least 8 characters', prefixIcon: Icons.lock_outline_rounded, obscureText: _obscurePassword, validator: Validator.validatePassword)),
          const SizedBox(height: AppDimensions.space16),
          LabeledField(label: 'Confirm new password', child: AppTextField(controller: _confirmPasswordController, hintText: 'Re-enter your password', prefixIcon: Icons.lock_outline_rounded, obscureText: _obscurePassword, validator: (value) => value != _passwordController.text ? 'Passwords do not match' : null)),
          Align(alignment: Alignment.centerRight, child: TextButton.icon(onPressed: () => setState(() => _obscurePassword = !_obscurePassword), icon: Icon(_obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined, color: AppColors.primary), label: Text(_obscurePassword ? 'Show passwords' : 'Hide passwords'))),
        ])),
      )),
      PrimaryBottomBar(label: 'Reset password', enabled: _canSubmit, isLoading: _isSubmitting, onPressed: _submit),
    ]),
  );
