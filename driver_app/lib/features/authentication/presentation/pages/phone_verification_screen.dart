import 'dart:async';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/register_driver_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_otp_usecase.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/profile_picture_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:material_ui/material_ui.dart';

import '../widgets/verification_content.dart';

/// Phone verification (A2) — OTP entry for the HireD driver onboarding flow.
class PhoneVerificationScreen extends StatefulWidget {
  const PhoneVerificationScreen({
    super.key,
    required this.phoneNumber,
    required this.name,
    required this.email,
    required this.password,
    this.currentStep = 1,
    this.totalSteps = AppDimensions.onboardingTotalSteps,
    this.resendCooldownSeconds = 24,
    this.showCancelOnboarding = true,
  });

  final String phoneNumber;
  final String name;
  final String email;
  final String password;
  final int currentStep;
  final int totalSteps;
  final int resendCooldownSeconds;

  /// Signup/onboarding OTP shows cancel-to-login; keep false for non-onboarding hosts.
  final bool showCancelOnboarding;

  @override
  State<PhoneVerificationScreen> createState() =>
      _PhoneVerificationScreenState();
}

class _PhoneVerificationScreenState extends State<PhoneVerificationScreen> {
  final _otpController = TextEditingController();
  RegisterDriverUseCase? _registerDriverUseCase;
  SendOtpUseCase? _sendOtpUseCase;
  late final ValueNotifier<int> _resendSecondsNotifier;
  Timer? _resendTimer;
  bool _isVerifying = false;
  bool _isResending = false;

  bool get _canVerify =>
      _otpController.text.length == AppDimensions.otpLength;

  double get _progress =>
      widget.currentStep.clamp(1, widget.totalSteps) / widget.totalSteps;

  RegisterDriverUseCase get _registerDriver =>
      _registerDriverUseCase ??= AuthInjector.createRegisterDriverUseCase();

  SendOtpUseCase get _sendOtp =>
      _sendOtpUseCase ??= SendOtpUseCase(AuthInjector.createAuthRepository());

  @override
  void initState() {
    super.initState();
    _resendSecondsNotifier = ValueNotifier<int>(widget.resendCooldownSeconds);
    _startResendTimer();
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
    _resendSecondsNotifier.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _startResendTimer() {
    _resendTimer?.cancel();
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSecondsNotifier.value <= 1) {
        timer.cancel();
        _resendSecondsNotifier.value = 0;
        return;
      }
      _resendSecondsNotifier.value -= 1;
    });
  }

  Future<void> _onResend() async {
    if (_isResending || _resendSecondsNotifier.value > 0) return;

    setState(() => _isResending = true);
    final outcome = await _sendOtp(widget.phoneNumber);

    if (!mounted) return;
    setState(() => _isResending = false);

    outcome.fold(
      (failure) {
        AppSnackBar.error(context, failure.message);
      },
      (result) {
        _otpController.clear();
        _resendSecondsNotifier.value = widget.resendCooldownSeconds;
        _startResendTimer();
        AppSnackBar.success(
          context,
          result.message.isNotEmpty ? result.message : 'OTP sent',
        );
      },
    );
  }

  void _onChangeNumber() {
    Navigator.maybePop(context);
  }

  Future<void> _onVerify() async {
    if (!_canVerify || _isVerifying) return;

    FocusScope.of(context).unfocus();

    setState(() => _isVerifying = true);

    final outcome = await _registerDriver(
      name: widget.name,
      email: widget.email,
      phone: widget.phoneNumber,
      password: widget.password,
      otp: _otpController.text,
    );

    if (!mounted) return;
    setState(() => _isVerifying = false);

    await outcome.fold(
      (failure) async {
        AppSnackBar.error(context, failure.message);
      },
      (result) async {
        if (result.onboardingToken.isEmpty || result.refreshToken.isEmpty) {
          AppSnackBar.error(
            context,
            'Missing onboarding session. Please try again.',
          );
          return;
        }

        await OnboardingInjector.createTokenRepository().saveOnboardingSession(
          onboardingToken: result.onboardingToken,
          refreshToken: result.refreshToken,
        );

        if (!mounted) return;
        AppSnackBar.success(context, result.message);
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute<void>(
            builder: (_) => ProfilePictureScreen(driverName: widget.name),
          ),
          (route) => false,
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
        actions: [
          if (widget.showCancelOnboarding) const CancelOnboardingButton(),
          Padding(
            padding: const EdgeInsets.only(right: AppDimensions.screenPaddingH),
            child: Center(
              child: Text(
                OnboardingStrings.stepLabel(
                  widget.currentStep,
                  widget.totalSteps,
                ),
                style: AppTextStyles.bodySmall(
                  color: AppColors.textSecondary,
                  fontWeight: FontWeight.w600,
                ).copyWith(height: 19.5 / 13),
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          const SizedBox(height: AppDimensions.space8),
          StepProgressBar(progress: _progress),
          const SizedBox(height: AppDimensions.space20),
          Expanded(
            child: Center(
              child: ValueListenableBuilder<int>(
                valueListenable: _resendSecondsNotifier,
                builder: (context, seconds, _) => VerificationContent(
                  phoneNumber: widget.phoneNumber,
                  otpController: _otpController,
                  resendSecondsRemaining: seconds,
                  onChangeNumber: _onChangeNumber,
                  onResend: _onResend,
                ),
              ),
            ),
          ),
          ListenableBuilder(
            listenable: _otpController,
            builder: (context, _) => PrimaryBottomBar(
              label: 'Verify',
              enabled: _canVerify,
              isLoading: _isVerifying,
              onPressed: _onVerify,
            ),
          ),
        ],
      ),
    );
  }
}
