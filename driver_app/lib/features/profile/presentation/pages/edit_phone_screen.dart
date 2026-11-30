import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/presentation/widgets/mobile_number_field.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/pages/verify_contact_otp_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Collects a new phone number, then opens OTP verification.
class EditPhoneScreen extends StatefulWidget {
  const EditPhoneScreen({
    super.key,
    required this.updateContact,
    this.currentPhone,
  });

  final UpdateDriverContact updateContact;
  final String? currentPhone;

  @override
  State<EditPhoneScreen> createState() => _EditPhoneScreenState();
}

class _EditPhoneScreenState extends State<EditPhoneScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _mobileController;
  bool _isSubmitting = false;
  String? _phoneFieldError;

  @override
  void initState() {
    super.initState();
    _mobileController = TextEditingController(
      text: _localDigits(widget.currentPhone),
    );
    _mobileController.addListener(() {
      if (_phoneFieldError != null) {
        setState(() => _phoneFieldError = null);
      } else {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _mobileController.dispose();
    super.dispose();
  }

  static String _localDigits(String? international) {
    if (international == null) return '';
    final digits = international.replaceAll(RegExp(r'\D'), '');
    if (digits.length >= 10) return digits.substring(digits.length - 10);
    return digits;
  }

  String _internationalPhone() {
    final digits = _mobileController.text.replaceAll(RegExp(r'\D'), '');
    return '+91$digits';
  }

  bool get _canSubmit =>
      _mobileController.text.replaceAll(RegExp(r'\D'), '').length == 10 &&
      !_isSubmitting;

  Future<void> _onSendOtp() async {
    setState(() => _phoneFieldError = null);
    if (!_formKey.currentState!.validate() || _isSubmitting) return;
    FocusScope.of(context).unfocus();

    final phone = _internationalPhone();
    final currentDigits = _localDigits(widget.currentPhone);
    final nextDigits = _mobileController.text.replaceAll(RegExp(r'\D'), '');
    if (currentDigits.isNotEmpty && currentDigits == nextDigits) {
      setState(() => _phoneFieldError = ProfileStrings.phoneUnchanged);
      _formKey.currentState?.validate();
      return;
    }

    setState(() => _isSubmitting = true);
    final outcome = await widget.updateContact.sendPhoneOtp(
      phone,
      currentPhone: widget.currentPhone,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    await outcome.fold(
      (failure) async {
        final message = failure.message.isNotEmpty
            ? failure.message
            : ProfileStrings.otpSendFailed;
        if (failure is ValidationFailure ||
            failure is ConflictFailure ||
            message.toLowerCase().contains('phone')) {
          setState(() => _phoneFieldError = message);
          _formKey.currentState?.validate();
          return;
        }
        AppSnackBar.error(context, message);
      },
      (_) async {
        final verified = await Navigator.push<bool>(
          context,
          MaterialPageRoute<bool>(
            builder: (_) => VerifyContactOtpScreen.phone(
              phone: phone,
              updateContact: widget.updateContact,
            ),
          ),
        );
        if (!mounted) return;
        if (verified == true) {
          Navigator.pop(context, phone);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.editPhoneTitle,
          style: AppTextStyles.titleMedium(color: AppColors.onSurface),
        ),
        backgroundColor: AppColors.scaffoldBackground,
      ),
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space16,
                AppDimensions.screenPaddingH,
                AppDimensions.screenPaddingBottom,
              ),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      ProfileStrings.editPhoneSubtitle,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: ProfileStrings.labelPhone,
                      child: MobileNumberField(
                        controller: _mobileController,
                        validator: (value) {
                          if (_phoneFieldError != null) return _phoneFieldError;
                          return Validator.validatePhone(value);
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          PrimaryBottomBar(
            label: ProfileStrings.sendOtpCta,
            enabled: _canSubmit,
            isLoading: _isSubmitting,
            onPressed: _onSendOtp,
          ),
        ],
      ),
    );
  }
}
