import 'dart:async';

import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/verify_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/reset_password_screen.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';

/// Hosts the shared OTP screen for the forgot-password flow (resend timer).
class ForgotPasswordOtpScreen extends StatefulWidget {
  const ForgotPasswordOtpScreen({
    super.key,
    required this.phoneNumber,
    this.resendCooldownSeconds = 24,
  });

  final String phoneNumber;
  final int resendCooldownSeconds;

  @override
  State<ForgotPasswordOtpScreen> createState() =>
      _ForgotPasswordOtpScreenState();
}

class _ForgotPasswordOtpScreenState extends State<ForgotPasswordOtpScreen> {
  late final SendForgotPasswordOtpUseCase _sendOtpUseCase;
  late final VerifyForgotPasswordOtpUseCase _verifyOtpUseCase;
  late int _resendSecondsRemaining;
  Timer? _resendTimer;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _sendOtpUseCase = AuthInjector.createSendForgotPasswordOtpUseCase();
    _verifyOtpUseCase = AuthInjector.createVerifyForgotPasswordOtpUseCase();
    _resendSecondsRemaining = widget.resendCooldownSeconds;
    _startResendTimer();
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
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
    if (_resendSecondsRemaining > 0) return;

    final outcome = await _sendOtpUseCase(widget.phoneNumber);
    if (!mounted) return;

    outcome.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) {
        AppSnackBar.success(context, 'OTP sent again');
        setState(() {
          _resendSecondsRemaining = widget.resendCooldownSeconds;
          _errorMessage = null;
        });
        _startResendTimer();
      },
    );
  }

  Future<bool> _onVerify(String otp) async {
    final outcome = await _verifyOtpUseCase(
      phone: widget.phoneNumber,
      otp: otp,
    );

    if (!mounted) return false;

    return outcome.fold(
      (failure) {
        setState(() => _errorMessage = failure.message);
        AppSnackBar.error(context, failure.message);
        return false;
      },
      (_) {
        Navigator.push(
          context,
          MaterialPageRoute<void>(
            builder: (_) => ResetPasswordScreen(
              phoneNumber: widget.phoneNumber,
              otp: otp,
            ),
          ),
        );
        return true;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return OtpVerificationScreen(
      mode: OtpVerificationMode.phoneAuth,
      phoneNumber: widget.phoneNumber,
      title: 'Verify your mobile number',
      subtitle: 'We sent a 6-digit OTP to',
      verifyLabel: 'Verify',
      resendSecondsRemaining: _resendSecondsRemaining,
      errorMessage: _errorMessage,
      onVerify: _onVerify,
      onResend: _onResend,
      onChangeNumber: () => Navigator.maybePop(context),
    );
  }
}
