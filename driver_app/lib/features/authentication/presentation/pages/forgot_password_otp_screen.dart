import 'dart:async';

import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/domain/usecases/verify_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/reset_password_screen.dart';
import 'package:driver_app/features/authentication/presentation/pages/sign_in_screen.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Hosts the shared OTP screen for the forgot-password flow.
///
/// Calls `verify-password-reset-otp` and keeps [resetToken] in memory only.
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
        AppSnackBar.success(
          context,
          'If this phone number is registered, an OTP has been sent',
        );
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
        // Suspended account — stop recovery and return to login.
        if (failure.message.toLowerCase().contains('suspend')) {
          Navigator.pushAndRemoveUntil(
            context,
            MaterialPageRoute<void>(
              builder: (_) => const SignInScreen(),
            ),
            (_) => false,
          );
        }
        return false;
      },
      (result) {
        Navigator.push(
          context,
          MaterialPageRoute<void>(
            builder: (_) => ResetPasswordScreen(
              resetToken: result.resetToken,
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
