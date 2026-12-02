import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/shared/utils/tel_uri.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/otp_input_row.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

/// Layout mode for the shared OTP verification screen.
enum OtpVerificationMode {
  /// Auth / onboarding phone verification.
  phoneAuth,

  /// End-trip OTP from the customer.
  tripClose,
}

/// Reusable OTP entry screen for auth and trip close.
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.mode,
    required this.onVerify,
    this.phoneNumber,
    this.title,
    this.subtitle,
    this.supportPhone,
    this.onResend,
    this.onChangeNumber,
    this.resendSecondsRemaining = 0,
    this.verifyLabel = 'Verify',
    this.errorMessage,
    this.infoMessage,
  });

  final OtpVerificationMode mode;
  final Future<dynamic> Function(String otp) onVerify;
  final String? phoneNumber;
  final String? title;
  final String? subtitle;
  final String? supportPhone;
  final VoidCallback? onResend;
  final VoidCallback? onChangeNumber;
  final int resendSecondsRemaining;
  final String verifyLabel;
  final String? errorMessage;

  /// Inline notice shown in the body (avoids a floating snackbar over Verify).
  final String? infoMessage;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final _otpController = TextEditingController();
  bool _isVerifying = false;
  String? _inlineError;

  bool get _canVerify =>
      _otpController.text.length == AppDimensions.otpLength && !_isVerifying;

  bool get _isTripClose => widget.mode == OtpVerificationMode.tripClose;

  @override
  void initState() {
    super.initState();
    _inlineError = widget.errorMessage;
    _otpController.addListener(() {
      if (_inlineError != null) {
        setState(() => _inlineError = null);
      } else {
        setState(() {});
      }
    });
  }

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }

  Future<void> _handleVerify() async {
    if (!_canVerify) return;
    FocusScope.of(context).unfocus();
    setState(() => _isVerifying = true);
    final result = await widget.onVerify(_otpController.text);
    if (!mounted) return;
    
    // Support bool (true=success, false=generic error) or String? (null=success, string=error message)
    final bool isSuccess = result is bool ? result : result == null;
    final String? customError = result is String ? result : null;

    if (isSuccess) {
      setState(() => _isVerifying = false);
      if (_isTripClose) {
        Navigator.pop(context, true);
      }
      return;
    }
    setState(() {
      _isVerifying = false;
      _inlineError = customError ??
          widget.errorMessage ??
          (_isTripClose
              ? 'Incorrect OTP. Please try again.'
              : 'Invalid OTP. Please try again.');
    });
  }

  Future<void> _contactSupport() async {
    final phone = widget.supportPhone;
    if (phone == null || phone.isEmpty) return;
    final uri = telUri(phone);
    if (uri == null) return;
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && mounted) {
        AppSnackBar.error(context, 'Could not open the phone dialer.');
      }
    } catch (_) {
      if (mounted) {
        AppSnackBar.error(context, 'Could not open the phone dialer.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.title ??
        (_isTripClose
            ? 'Enter trip OTP'
            : 'Verify your mobile number');
    final subtitle = widget.subtitle ??
        (_isTripClose
            ? 'Ask the customer for the 6-digit code to close this trip.'
            : 'We sent a 6-digit OTP to');

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        leading: IconButton(
          onPressed: () => Navigator.maybePop(context),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            size: AppDimensions.iconSm,
            color: AppColors.textPrimary,
          ),
        ),
        title: Text(
          _isTripClose ? 'Close trip' : 'Verification',
          style: AppTextStyles.titleMedium(),
        ),
        centerTitle: true,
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
              child: Column(
                children: [
                  _OtpHeroIcon(isTripClose: _isTripClose),
                  const SizedBox(height: AppDimensions.space16),
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.titleLarge(),
                  ),
                  const SizedBox(height: AppDimensions.space6),
                  Text(
                    subtitle,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.bodyMedium(),
                  ),
                  if (!_isTripClose && widget.phoneNumber != null) ...[
                    const SizedBox(height: AppDimensions.space4),
                    if (widget.onChangeNumber != null)
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Flexible(
                            child: Text(
                              widget.phoneNumber!,
                              overflow: TextOverflow.ellipsis,
                              style: AppTextStyles.bodyMedium(
                                color: AppColors.textPrimary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          const SizedBox(width: AppDimensions.space4),
                          AppButton(
                            label: 'Change',
                            variant: AppButtonVariant.text,
                            expand: false,
                            onPressed: widget.onChangeNumber,
                          ),
                        ],
                      )
                    else
                      Text(
                        widget.phoneNumber!,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                  ],
                  if (widget.infoMessage != null) ...[
                    const SizedBox(height: AppDimensions.space16),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppDimensions.space12,
                        vertical: AppDimensions.space10,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.infoLight,
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusMd),
                        border: Border.all(color: AppColors.infoBorder),
                      ),
                      child: Text(
                        widget.infoMessage!,
                        textAlign: TextAlign.center,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.infoText,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: AppDimensions.space20),
                  OtpInputRow(
                    controller: _otpController,
                    onChanged: (_) => setState(() {}),
                  ),
                  if (_inlineError != null) ...[
                    const SizedBox(height: AppDimensions.space12),
                    Text(
                      _inlineError!,
                      textAlign: TextAlign.center,
                      style: AppTextStyles.errorCaption(),
                    ),
                  ],
                  if (!_isTripClose && widget.onResend != null) ...[
                    const SizedBox(height: AppDimensions.space16),
                    AppButton(
                      label: widget.resendSecondsRemaining <= 0
                          ? 'Resend OTP'
                          : 'Resend OTP in ${widget.resendSecondsRemaining}s',
                      variant: AppButtonVariant.text,
                      expand: false,
                      enabled: widget.resendSecondsRemaining <= 0,
                      onPressed: widget.onResend,
                    ),
                  ],
                  if (_isTripClose) ...[
                    const SizedBox(height: AppDimensions.space24),
                    AppButton(
                      label: 'Contact support',
                      variant: AppButtonVariant.text,
                      expand: false,
                      onPressed: _contactSupport,
                    ),
                  ],
                ],
              ),
            ),
          ),
          PrimaryBottomBar(
            label: widget.verifyLabel,
            enabled: _canVerify,
            isLoading: _isVerifying,
            onPressed: _handleVerify,
          ),
        ],
      ),
    );
  }
}

class _OtpHeroIcon extends StatelessWidget {
  const _OtpHeroIcon({required this.isTripClose});

  final bool isTripClose;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: AppDimensions.iconTileSize,
      height: AppDimensions.iconTileSize,
      decoration: BoxDecoration(
        color: AppColors.brandLight,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      alignment: Alignment.center,
      child: Icon(
        isTripClose
            ? Icons.lock_outline_rounded
            : Icons.chat_bubble_outline_rounded,
        size: AppDimensions.iconLg,
        color: AppColors.primary,
      ),
    );
  }
}
