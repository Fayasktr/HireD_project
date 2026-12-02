import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/pages/verify_contact_otp_screen.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Collects a new email, then opens OTP verification.
class EditEmailScreen extends StatefulWidget {
  const EditEmailScreen({
    super.key,
    required this.updateContact,
    this.currentEmail,
  });

  final UpdateDriverContact updateContact;
  final String? currentEmail;

  @override
  State<EditEmailScreen> createState() => _EditEmailScreenState();
}

class _EditEmailScreenState extends State<EditEmailScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _emailController;
  bool _isSubmitting = false;
  String? _emailFieldError;

  @override
  void initState() {
    super.initState();
    _emailController = TextEditingController(text: widget.currentEmail ?? '');
    _emailController.addListener(() {
      if (_emailFieldError != null) {
        setState(() => _emailFieldError = null);
      } else {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  bool get _canSubmit =>
      _emailController.text.trim().isNotEmpty && !_isSubmitting;

  Future<void> _onSendOtp() async {
    setState(() => _emailFieldError = null);
    if (!_formKey.currentState!.validate() || _isSubmitting) return;
    FocusScope.of(context).unfocus();

    final email = _emailController.text.trim();
    final current = widget.currentEmail?.trim().toLowerCase();
    if (current != null &&
        current.isNotEmpty &&
        current == email.toLowerCase()) {
      setState(() => _emailFieldError = ProfileStrings.emailUnchanged);
      _formKey.currentState?.validate();
      return;
    }

    setState(() => _isSubmitting = true);
    final outcome = await widget.updateContact.sendEmailOtp(
      email,
      currentEmail: widget.currentEmail,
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
            message.toLowerCase().contains('email')) {
          setState(() => _emailFieldError = message);
          _formKey.currentState?.validate();
          return;
        }
        AppSnackBar.error(context, message);
      },
      (_) async {
        final verified = await Navigator.push<bool>(
          context,
          MaterialPageRoute<bool>(
            builder: (_) => VerifyContactOtpScreen.email(
              email: email,
              updateContact: widget.updateContact,
            ),
          ),
        );
        if (!mounted) return;
        if (verified == true) {
          Navigator.pop(context, email);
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
          ProfileStrings.editEmailTitle,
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
                      ProfileStrings.editEmailSubtitle,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: ProfileStrings.labelEmail,
                      child: TextFormField(
                        controller: _emailController,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.done,
                        autofillHints: const [AutofillHints.email],
                        validator: (value) {
                          if (_emailFieldError != null) return _emailFieldError;
                          return Validator.validateEmail(value);
                        },
                        decoration: const InputDecoration(
                          hintText: 'name@example.com',
                        ),
                        onFieldSubmitted: (_) => _onSendOtp(),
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
