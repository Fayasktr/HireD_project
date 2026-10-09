import 'dart:async';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/data/datasources/auth_remote_datasource.dart';
import 'package:driver_app/features/authentication/data/repositories/auth_repository_impl.dart';
import 'package:driver_app/features/authentication/domain/usecases/register_driver_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_otp_usecase.dart';
import 'package:driver_app/features/onboardings/di/onboarding_injector.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_onboarding_flow.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:driver_app/shared/widgets/step_progress_bar.dart';
import 'package:flutter/material.dart';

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
  });

  final String phoneNumber;
  final String name;
  final String email;
  final String password;
  final int currentStep;
  final int totalSteps;
  final int resendCooldownSeconds;

  @override
  State<PhoneVerificationScreen> createState() =>
      _PhoneVerificationScreenState();
}

class _PhoneVerificationScreenState extends State<PhoneVerificationScreen> {
  final _otpController = TextEditingController();
  late final RegisterDriverUseCase _registerDriverUseCase;
  late final SendOtpUseCase _sendOtpUseCase;
  late int _resendSecondsRemaining;
  Timer? _resendTimer;
  bool _isVerifying = false;
  bool _isResending = false;

  bool get _canVerify =>
      _otpController.text.length == AppDimensions.otpLength;

  double get _progress =>
      widget.currentStep.clamp(1, widget.totalSteps) / widget.totalSteps;

  @override
  void initState() {
    super.initState();
    final repository = AuthRepositoryImpl(AuthRemoteDataSourceImpl());
    _registerDriverUseCase = RegisterDriverUseCase(repository);
    _sendOtpUseCase = SendOtpUseCase(repository);
    _resendSecondsRemaining = widget.resendCooldownSeconds;
    _otpController.addListener(() => setState(() {}));
    _startResendTimer();
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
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
      if (_resendSecondsRemaining <= 1) {
        timer.cancel();
        setState(() => _resendSecondsRemaining = 0);
        return;
      }
      setState(() => _resendSecondsRemaining -= 1);
    });
  }

  Future<void> _onResend() async {
    if (_isResending || _resendSecondsRemaining > 0) return;

    setState(() => _isResending = true);
    final outcome = await _sendOtpUseCase(
      email: widget.email,
      phone: widget.phoneNumber,
    );

    if (!mounted) return;
    setState(() => _isResending = false);

    outcome.fold(
      (failure) {
        AppSnackBar.error(context, failure.message);
      },
      (result) {
        _otpController.clear();
        setState(() => _resendSecondsRemaining = widget.resendCooldownSeconds);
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

    final outcome = await _registerDriverUseCase(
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
        if (result.onboardingToken.isEmpty) {
          AppSnackBar.error(
            context,
            'Missing onboarding session. Please try again.',
          );
          return;
        }

        await OnboardingInjector.createTokenRepository()
            .saveOnBoardingToken(result.onboardingToken);

        if (!mounted) return;
        AppSnackBar.success(context, result.message);
        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute<void>(
            builder: (_) => const DocumentOnboardingFlow(),
          ),
          (route) => false,
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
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
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: AppDimensions.screenPaddingH),
            child: Center(
              child: Text(
                'Step ${widget.currentStep} of ${widget.totalSteps}',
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
              child: VerificationContent(
                phoneNumber: widget.phoneNumber,
                otpController: _otpController,
                resendSecondsRemaining: _resendSecondsRemaining,
                onChangeNumber: _onChangeNumber,
                onResend: _onResend,
              ),
            ),
          ),
          PrimaryBottomBar(
            label: 'Verify',
            enabled: _canVerify,
            isLoading: _isVerifying,
            onPressed: _onVerify,
          ),
        ],
      ),
    );
  }
}
