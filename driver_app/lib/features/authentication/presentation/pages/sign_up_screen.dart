import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/data/repositories/auth_repository_impl.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_otp_usecase.dart';
import 'package:driver_app/features/authentication/presentation/widgets/mobile_number_field.dart';
import 'package:driver_app/features/authentication/presentation/widgets/terms_and_privacy_text.dart';
import 'package:driver_app/features/authentication/presentation/pages/phone_verification_screen.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';
import '../../../../config/theme/app_colors.dart';

/// Create account screen — email & password sign-up for HireD drivers.
class SignUpScreen extends StatefulWidget {
  const SignUpScreen({super.key});

  @override
  State<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends State<SignUpScreen> {
  final _formKey = GlobalKey<FormState>();

  final _fullNameController = TextEditingController();
  final _mobileController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  late final SendOtpUseCase _sendOtpUseCase;

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  bool _isSubmitting = false;

  bool get _isFormFilled =>
      _fullNameController.text.trim().isNotEmpty &&
      _mobileController.text.trim().isNotEmpty &&
      _emailController.text.trim().isNotEmpty &&
      _passwordController.text.length >= 8 &&
      _confirmPasswordController.text.isNotEmpty;

  @override
  void initState() {
    super.initState();
    _sendOtpUseCase = SendOtpUseCase(
      AuthRepositoryImpl(AuthRemoteDataSourceImpl()),
    );
    for (final c in [
      _fullNameController,
      _mobileController,
      _emailController,
      _passwordController,
      _confirmPasswordController,
    ]) {
      c.addListener(() => setState(() {}));
    }
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _mobileController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  /// Builds international phone format from the +91 mobile field.
  String _internationalPhone() {
    final digits = _mobileController.text.replaceAll(RegExp(r'\D'), '');
    return '+91$digits';
  }

  Future<void> _onCreateAccount() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;

    FocusScope.of(context).unfocus();

    final name = _fullNameController.text.trim();
    final email = _emailController.text.trim();
    final phone = _internationalPhone();
    final password = _passwordController.text;

    setState(() => _isSubmitting = true);

    final outcome = await _sendOtpUseCase(email: email, phone: phone);

    if (!mounted) return;
    setState(() => _isSubmitting = false);

    outcome.fold(
      (failure) {
        AppSnackBar.error(context, failure.message);
      },
      (_) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => PhoneVerificationScreen(
              phoneNumber: phone,
              name: name,
              email: email,
              password: password,
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Scaffold(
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
                      'Create your account',
                      style: textTheme.headlineMedium,
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      'Join HireD as a driver.',
                      style: textTheme.bodyMedium,
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: 'Full name',
                      child: AppTextField(
                        controller: _fullNameController,
                        hintText: 'Ramesh Kumar',
                        prefixIcon: Icons.person_outline_rounded,
                        textInputAction: TextInputAction.next,
                        keyboardType: TextInputType.name,
                        textCapitalization: TextCapitalization.words,
                        validator: (value) => Validator.validateText(
                          value,
                          fieldName: 'Full name',
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: 'Mobile number',
                      helperText:
                          'We will send a 6-digit OTP to verify this number.',
                      child: MobileNumberField(controller: _mobileController),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: 'Email address',
                      helperText: 'Used for updates and account recovery.',
                      child: AppTextField(
                        controller: _emailController,
                        hintText: 'name@example.com',
                        prefixIcon: Icons.mail_outline_rounded,
                        textInputAction: TextInputAction.next,
                        keyboardType: TextInputType.emailAddress,
                        validator: Validator.validateEmail,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: 'Password',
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
                    const SizedBox(height: AppDimensions.space24),
                    const TermsAndPrivacyText(),
                    const SizedBox(height: AppDimensions.space16),
                    Center(
                      child: TextButton(
                        onPressed: () {
                          Navigator.pushReplacement(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const SignInScreen(),
                            ),
                          );
                        },
                        child: Text(
                          'Already have an account? Log in',
                          style: textTheme.bodyMedium?.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          PrimaryBottomBar(
            label: 'Create account',
            enabled: _isFormFilled,
            isLoading: _isSubmitting,
            onPressed: _onCreateAccount,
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
