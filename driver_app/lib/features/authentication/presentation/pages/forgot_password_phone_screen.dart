import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_forgot_password_otp_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/forgot_password_otp_screen.dart';
import 'package:driver_app/features/authentication/presentation/widgets/mobile_number_field.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Collects the registered phone number to start forgot-password OTP.
class ForgotPasswordPhoneScreen extends StatefulWidget {
  const ForgotPasswordPhoneScreen({
    super.key,
    this.initialPhone,
    this.title = 'Forgot password',
    this.subtitle =
        'Enter the mobile number you used to register. We will send a 6-digit OTP to verify it.',
  });

  /// Optional `+91…` (or digits) from Profile → Change password.
  final String? initialPhone;
  final String title;
  final String subtitle;

  @override
  State<ForgotPasswordPhoneScreen> createState() =>
      _ForgotPasswordPhoneScreenState();
}

class _ForgotPasswordPhoneScreenState extends State<ForgotPasswordPhoneScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _mobileController;

  late final SendForgotPasswordOtpUseCase _sendForgotPasswordOtpUseCase;

  bool _isSubmitting = false;

  bool get _isFormFilled => _mobileController.text.trim().isNotEmpty;

  static String _localDigits(String? international) {
    if (international == null) return '';
    final digits = international.replaceAll(RegExp(r'\D'), '');
    if (digits.length >= 10) return digits.substring(digits.length - 10);
    return digits;
  }

  @override
  void initState() {
    super.initState();
    _mobileController = TextEditingController(
      text: _localDigits(widget.initialPhone),
    );
    _sendForgotPasswordOtpUseCase =
        AuthInjector.createSendForgotPasswordOtpUseCase();
  }

  @override
  void dispose() {
    _mobileController.dispose();
    super.dispose();
  }

  String _internationalPhone() {
    final digits = _mobileController.text.replaceAll(RegExp(r'\D'), '');
    return '+91$digits';
  }

  Future<void> _onSendOtp() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;

    FocusScope.of(context).unfocus();

    final phone = _internationalPhone();
    setState(() => _isSubmitting = true);

    final outcome = await _sendForgotPasswordOtpUseCase(phone);

    if (!mounted) return;
    setState(() => _isSubmitting = false);

    outcome.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) {
        // Same confirmation whether or not the phone is registered.
        AppSnackBar.success(
          context,
          'If this phone number is registered, an OTP has been sent',
        );
        Navigator.push(
          context,
          MaterialPageRoute<void>(
            builder: (_) => ForgotPasswordOtpScreen(phoneNumber: phone),
          ),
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
                      widget.title,
                      style: AppTextStyles.titleLarge(),
                    ),
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      widget.subtitle,
                      style: AppTextStyles.bodyMedium(),
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: 'Mobile number',
                      helperText:
                          'Use the same number linked to your HireD account.',
                      child: MobileNumberField(controller: _mobileController),
                    ),
                  ],
                ),
              ),
            ),
          ),
          ListenableBuilder(
            listenable: _mobileController,
            builder: (context, _) => PrimaryBottomBar(
              label: 'Send OTP',
              enabled: _isFormFilled,
              isLoading: _isSubmitting,
              onPressed: _onSendOtp,
            ),
          ),
        ],
      ),
    );
  }
}
