import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/di/auth_injector.dart';
import 'package:driver_app/features/authentication/domain/usecases/send_password_reset_otp_usecase.dart';
import 'package:driver_app/features/authentication/presentation/pages/reset_password_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:flutter/material.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  late final SendPasswordResetOtpUseCase _sendOtp;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _sendOtp = AuthInjector.createSendPasswordResetOtpUseCase();
    _phoneController.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || _isSubmitting) return;
    setState(() => _isSubmitting = true);
    final phone = _phoneController.text.trim();
    final outcome = await _sendOtp(phone);
    if (!mounted) return;
    setState(() => _isSubmitting = false);
    outcome.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) => Navigator.push(
        context,
        MaterialPageRoute<void>(builder: (_) => ResetPasswordScreen(phone: phone)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: Column(children: [
      Expanded(child: SingleChildScrollView(
        padding: const EdgeInsets.all(AppDimensions.screenPaddingH),
        child: Form(key: _formKey, child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Reset your password', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: AppDimensions.space8),
            const Text('Enter your registered mobile number. We’ll send a verification code.'),
            const SizedBox(height: AppDimensions.space24),
            LabeledField(label: 'Mobile number', child: AppTextField(
              controller: _phoneController,
              hintText: '+91 99999 99999',
              prefixIcon: Icons.phone_outlined,
              keyboardType: TextInputType.phone,
              validator: Validator.validateInternationalPhone,
            )),
          ],
        )),
      )),
      PrimaryBottomBar(label: 'Send OTP', enabled: Validator.validateInternationalPhone(_phoneController.text) == null, isLoading: _isSubmitting, onPressed: _submit),
    ]),
  );
