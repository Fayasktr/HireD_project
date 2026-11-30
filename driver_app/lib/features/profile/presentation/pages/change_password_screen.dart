import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/utils/validator.dart';
import 'package:driver_app/features/authentication/presentation/pages/forgot_password_phone_screen.dart';
import 'package:driver_app/features/profile/domain/usecases/change_driver_password.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/labeled_field.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Profile → Change password (current + new), with forgot-password escape hatch.
class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({
    super.key,
    required this.changePassword,
    this.registeredPhone,
  });

  final ChangeDriverPassword changePassword;
  final String? registeredPhone;

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _currentController = TextEditingController();
  final _newController = TextEditingController();
  final _confirmController = TextEditingController();

  bool _obscureCurrent = true;
  bool _obscureNew = true;
  bool _obscureConfirm = true;
  bool _isSubmitting = false;

  String? _currentFieldError;
  String? _newFieldError;
  String? _confirmFieldError;

  @override
  void initState() {
    super.initState();
    _currentController.addListener(() {
      if (_currentFieldError != null) {
        setState(() => _currentFieldError = null);
      } else {
        setState(() {});
      }
    });
    _newController.addListener(() {
      if (_newFieldError != null) {
        setState(() => _newFieldError = null);
      } else {
        setState(() {});
      }
    });
    _confirmController.addListener(() {
      if (_confirmFieldError != null) {
        setState(() => _confirmFieldError = null);
      } else {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _currentController.dispose();
    _newController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  bool get _canSubmit =>
      _currentController.text.isNotEmpty &&
      _newController.text.isNotEmpty &&
      _confirmController.text.isNotEmpty &&
      !_isSubmitting;

  Future<void> _onSubmit() async {
    setState(() {
      _currentFieldError = null;
      _newFieldError = null;
      _confirmFieldError = null;
    });
    if (!_formKey.currentState!.validate() || _isSubmitting) return;
    FocusScope.of(context).unfocus();

    setState(() => _isSubmitting = true);
    final outcome = await widget.changePassword(
      currentPassword: _currentController.text,
      newPassword: _newController.text,
      confirmNewPassword: _confirmController.text,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    outcome.fold(
      _handleFailure,
      (_) {
        AppSnackBar.success(context, ProfileStrings.passwordChanged);
        Navigator.pop(context, true);
      },
    );
  }

  void _handleFailure(Failure failure) {
    final message = failure.message.isNotEmpty
        ? failure.message
        : ProfileStrings.passwordChangeFailed;

    if (failure is ValidationFailure && _assignFieldError(message)) {
      _formKey.currentState?.validate();
      return;
    }

    AppSnackBar.error(context, message);
  }

  /// Places [message] on the matching password field. Returns false when the
  /// message should stay a snackbar.
  bool _assignFieldError(String message) {
    final lower = message.toLowerCase();

    if (lower.contains('current password') ||
        lower.contains('old password') ||
        lower == 'current password is incorrect' ||
        (lower.contains('incorrect') && lower.contains('password'))) {
      setState(() => _currentFieldError = message);
      return true;
    }

    if (lower.contains('do not match') || lower.contains("don't match")) {
      setState(() => _confirmFieldError = message);
      return true;
    }

    if (lower.contains('must be different') ||
        lower.contains('new password') ||
        lower.contains('at least') ||
        lower.contains('have not used') ||
        lower.contains('choose a password')) {
      setState(() => _newFieldError = message);
      return true;
    }

    return false;
  }

  void _openForgotPassword() {
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => ForgotPasswordPhoneScreen(
          initialPhone: widget.registeredPhone,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffoldBackground,
      appBar: AppBar(
        title: Text(
          ProfileStrings.changePasswordTitle,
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
                      ProfileStrings.changePasswordSubtitle,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space24),
                    LabeledField(
                      label: ProfileStrings.labelCurrentPassword,
                      child: TextFormField(
                        controller: _currentController,
                        obscureText: _obscureCurrent,
                        textInputAction: TextInputAction.next,
                        validator: (value) {
                          if (_currentFieldError != null) {
                            return _currentFieldError;
                          }
                          if (value == null || value.isEmpty) {
                            return ProfileStrings.currentPasswordRequired;
                          }
                          return null;
                        },
                        decoration: InputDecoration(
                          hintText: '••••••••',
                          suffixIcon: IconButton(
                            onPressed: () => setState(
                              () => _obscureCurrent = !_obscureCurrent,
                            ),
                            icon: Icon(
                              _obscureCurrent
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: ProfileStrings.labelNewPassword,
                      child: TextFormField(
                        controller: _newController,
                        obscureText: _obscureNew,
                        textInputAction: TextInputAction.next,
                        validator: (value) {
                          if (_newFieldError != null) return _newFieldError;
                          return Validator.validatePassword(value);
                        },
                        decoration: InputDecoration(
                          hintText: 'At least 8 characters',
                          suffixIcon: IconButton(
                            onPressed: () =>
                                setState(() => _obscureNew = !_obscureNew),
                            icon: Icon(
                              _obscureNew
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    LabeledField(
                      label: ProfileStrings.labelConfirmNewPassword,
                      child: TextFormField(
                        controller: _confirmController,
                        obscureText: _obscureConfirm,
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _onSubmit(),
                        validator: (value) {
                          if (_confirmFieldError != null) {
                            return _confirmFieldError;
                          }
                          final base = Validator.validatePassword(value);
                          if (base != null) return base;
                          if (value != _newController.text) {
                            return ProfileStrings.passwordMismatch;
                          }
                          return null;
                        },
                        decoration: InputDecoration(
                          hintText: 'Re-enter new password',
                          suffixIcon: IconButton(
                            onPressed: () => setState(
                              () => _obscureConfirm = !_obscureConfirm,
                            ),
                            icon: Icon(
                              _obscureConfirm
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space12),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        onPressed: _openForgotPassword,
                        child: Text(
                          ProfileStrings.forgotPasswordLink,
                          style: AppTextStyles.bodyMedium(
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
          PrimaryBottomBar(
            label: ProfileStrings.saveNewPasswordCta,
            enabled: _canSubmit,
            isLoading: _isSubmitting,
            onPressed: _onSubmit,
          ),
        ],
      ),
    );
  }
}
