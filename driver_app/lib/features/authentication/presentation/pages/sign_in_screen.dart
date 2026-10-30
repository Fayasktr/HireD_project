import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/login_driver_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/forgot_password_phone_screen.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_up_screen.dart';
import 'package:driver_app/features/splash/domain/entities/startup_destination.dart';
import 'package:driver_app/features/splash/domain/usecases/resolve_startup_destination_usecase.dart';
import 'package:driver_app/features/splash/presentation/navigation/startup_destination_page.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_bloc.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_event.dart';
import 'package:driver_app/shared/auth/presentation/bloc/auth_user_state.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Email/password login for registered HireD drivers.
class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  final _formKey = GlobalKey<FormState>();

  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  late final LoginDriverUseCase _loginDriverUseCase;
  late final ResolveStartupDestinationUseCase _resolveStartupDestination;

  bool _obscurePassword = true;
  bool _isSubmitting = false;

  bool get _isFormFilled =>
      _emailController.text.trim().isNotEmpty &&
      _passwordController.text.length >= 8;

  @override
  void initState() {
    super.initState();
    _loginDriverUseCase = AuthInjector.createLoginDriverUseCase();
    _resolveStartupDestination = AuthInjector.createResolveStartupDestination();
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _onLogIn() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;

    FocusScope.of(context).unfocus();

    setState(() => _isSubmitting = true);

    final outcome = await _loginDriverUseCase(
      email: _emailController.text.trim(),
      password: _passwordController.text,
    );

    if (!mounted) return;

    final loginResult = outcome.fold((error) {
      setState(() => _isSubmitting = false);
      AppSnackBar.error(context, error.message);
      return null;
    }, (result) => result);

    if (loginResult == null) return;

    // Temporary: copy tokens from console for API testing (Postman / curl).
    debugPrint('Login accessToken: ${loginResult.accessToken}');
    debugPrint('Login refreshToken: ${loginResult.refreshToken}');

    // Seed + fetch GET /driver-auth/me into shared AuthUserBloc.
    final authBloc = context.read<AuthUserBloc>();
    final loaded = authBloc.stream.firstWhere(
      (state) => state is AuthUserLoaded || state is AuthUserFailure,
    );
    authBloc.add(AuthUserSessionStarted(loginResult));
    await loaded;

    final StartupDestination destination = await _resolveStartupDestination();
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute<void>(
        builder: (_) => pageForStartupDestination(destination),
      ),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    final canPop = Navigator.canPop(context);

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        // Only show back when there is a previous route (e.g. from Sign up).
        leading: canPop
            ? IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(
                  Icons.arrow_back_ios_new_rounded,
                  size: AppDimensions.iconSm,
                  color: AppColors.textPrimary,
                ),
              )
            : null,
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
                      'Welcome back',
                      style: textTheme.headlineMedium,
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      'Log in to see your trips and earnings.',
                      style: textTheme.bodyMedium,
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: 'Email address',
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
                      child: AppTextField(
                        controller: _passwordController,
                        hintText: 'Enter your password',
                        prefixIcon: Icons.lock_outline_rounded,
                        obscureText: _obscurePassword,
                        textInputAction: TextInputAction.done,
                        validator: Validator.validatePassword,
                        suffixIcon: _VisibilityToggle(
                          obscure: _obscurePassword,
                          onPressed: () => setState(
                            () => _obscurePassword = !_obscurePassword,
                          ),
                        ),
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) =>
                                  const ForgotPasswordPhoneScreen(),
                            ),
                          );
                        },
                        child: Text(
                          'Forgot password?',
                          style: textTheme.bodyMedium?.copyWith(
                            color: AppColors.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    Center(
                      child: TextButton(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const SignUpScreen(),
                            ),
                          );
                        },
                        child: Text(
                          'New to HireD? Create an account',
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
          ListenableBuilder(
            listenable: Listenable.merge([_emailController, _passwordController]),
            builder: (context, _) => PrimaryBottomBar(
              label: 'Log in',
              enabled: _isFormFilled,
              isLoading: _isSubmitting,
              onPressed: _onLogIn,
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
