import 'dart:async';

import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/shared/presentation/pages/otp_verification_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// OTP step for signed-in phone or email update.
class VerifyContactOtpScreen extends StatefulWidget {
  const VerifyContactOtpScreen._({
    required this.updateContact,
    required this.isEmail,
    this.email,
    this.phone,
  });

  factory VerifyContactOtpScreen.email({
    required String email,
    required UpdateDriverContact updateContact,
  }) {
    return VerifyContactOtpScreen._(
      updateContact: updateContact,
      isEmail: true,
      email: email,
    );
  }

  factory VerifyContactOtpScreen.phone({
    required String phone,
    required UpdateDriverContact updateContact,
  }) {
    return VerifyContactOtpScreen._(
      updateContact: updateContact,
      isEmail: false,
      phone: phone,
    );
  }

  final UpdateDriverContact updateContact;
  final bool isEmail;
  final String? email;
  final String? phone;

  @override
  State<VerifyContactOtpScreen> createState() => _VerifyContactOtpScreenState();
}

class _VerifyContactOtpScreenState extends State<VerifyContactOtpScreen> {
  static const _resendSeconds = 30;
  int _secondsRemaining = _resendSeconds;
  Timer? _timer;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _startTimer() {
    _timer?.cancel();
    setState(() => _secondsRemaining = _resendSeconds);
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_secondsRemaining <= 1) {
        timer.cancel();
        if (mounted) setState(() => _secondsRemaining = 0);
        return;
      }
      if (mounted) setState(() => _secondsRemaining -= 1);
    });
  }

  Future<bool> _onVerify(String otp) async {
    setState(() => _errorMessage = null);
    final outcome = widget.isEmail
        ? await widget.updateContact.verifyEmailOtp(
            email: widget.email!,
            otp: otp,
          )
        : await widget.updateContact.verifyPhoneOtp(
            internationalPhone: widget.phone!,
            otp: otp,
          );

    return outcome.fold(
      (failure) {
        if (mounted) {
          final message = failure.message.isNotEmpty
              ? failure.message
              : ProfileStrings.otpVerifyFailed;
          setState(() => _errorMessage = message);
          AppSnackBar.error(context, message);
        }
        return false;
      },
      (_) {
        if (mounted) {
          AppSnackBar.success(
            context,
            widget.isEmail
                ? ProfileStrings.emailVerifiedSuccess
                : ProfileStrings.phoneUpdated,
          );
          Navigator.pop(context, true);
        }
        return true;
      },
    );
  }

  Future<void> _onResend() async {
    if (_secondsRemaining > 0) return;
    final outcome = widget.isEmail
        ? await widget.updateContact.sendEmailOtp(
            widget.email!,
            currentEmail: widget.email,
            allowUnchanged: true,
          )
        : await widget.updateContact.sendPhoneOtp(widget.phone!);

    if (!mounted) return;
    outcome.fold(
      (failure) => AppSnackBar.error(
        context,
        failure.message.isNotEmpty
            ? failure.message
            : ProfileStrings.otpSendFailed,
      ),
      (_) {
        AppSnackBar.success(context, 'OTP sent again');
        _startTimer();
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final destination = widget.isEmail ? widget.email! : widget.phone!;
    return OtpVerificationScreen(
      mode: OtpVerificationMode.phoneAuth,
      phoneNumber: destination,
      title: widget.isEmail
          ? ProfileStrings.editEmailTitle
          : ProfileStrings.editPhoneTitle,
      subtitle: widget.isEmail
          ? 'Enter the 6-digit code sent to $destination'
          : 'Enter the 6-digit code sent to $destination',
      onVerify: _onVerify,
      onResend: _onResend,
      resendSecondsRemaining: _secondsRemaining,
      errorMessage: _errorMessage,
      onChangeNumber: () => Navigator.pop(context),
    );
  }
}
