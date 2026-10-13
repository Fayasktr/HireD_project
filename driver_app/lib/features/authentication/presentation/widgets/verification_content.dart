import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/authentication/presentation/widgets/otp_input_row.dart';
import 'package:flutter/material.dart';

/// Centered verification block: icon, title, phone, OTP cells, and helper links.
class VerificationContent extends StatelessWidget {
  const VerificationContent({
    super.key,
    required this.phoneNumber,
    required this.otpController,
    required this.resendSecondsRemaining,
    required this.onChangeNumber,
    required this.onResend,
    this.onOtpChanged,
  });

  final String phoneNumber;
  final TextEditingController otpController;
  final int resendSecondsRemaining;
  final VoidCallback onChangeNumber;
  final VoidCallback onResend;
  final ValueChanged<String>? onOtpChanged;

  bool get _canResend => resendSecondsRemaining <= 0;

  String get _resendLabel {
    if (_canResend) return 'Resend OTP';
    final minutes = (resendSecondsRemaining ~/ 60).toString().padLeft(2, '0');
    final seconds = (resendSecondsRemaining % 60).toString().padLeft(2, '0');
    return 'Resend OTP in $minutes:$seconds';
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
      ),
      child: Column(
        children: [
          const _MessageIconTile(),
          const SizedBox(height: AppDimensions.space16),
          Text(
            'Verify your mobile number',
            textAlign: TextAlign.center,
            style: AppTextStyles.titleLarge(),
          ),
          const SizedBox(height: AppDimensions.space6),
          Text(
            'We sent a 6-digit OTP to',
            textAlign: TextAlign.center,
            style: AppTextStyles.bodyMedium(),
          ),
          const SizedBox(height: AppDimensions.space4),
          _PhoneWithChange(
            phoneNumber: phoneNumber,
            onChange: onChangeNumber,
          ),
          const SizedBox(height: AppDimensions.space20),
          OtpInputRow(
            controller: otpController,
            onChanged: onOtpChanged,
          ),
          const SizedBox(height: AppDimensions.space16),
          TextButton(
            onPressed: _canResend ? onResend : null,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.primary,
              disabledForegroundColor: AppColors.textMuted,
              padding: EdgeInsets.zero,
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text(
              _resendLabel,
              style: AppTextStyles.bodySmall(
                color: _canResend ? AppColors.primary : AppColors.textMuted,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space8),
          TextButton(
            onPressed: onChangeNumber,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.primary,
              padding: EdgeInsets.zero,
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text(
              'Wrong number? Change mobile number',
              style: AppTextStyles.bodySmall(
                color: AppColors.primary,
                fontWeight: FontWeight.w600,
              ).copyWith(height: 19.5 / 13),
            ),
          ),
        ],
      ),
    );
  }
}

class _MessageIconTile extends StatelessWidget {
  const _MessageIconTile();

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
      child: const Icon(
        Icons.chat_bubble_outline_rounded,
        size: AppDimensions.iconLg,
        color: AppColors.primary,
      ),
    );
  }
}

class _PhoneWithChange extends StatelessWidget {
  const _PhoneWithChange({
    required this.phoneNumber,
    required this.onChange,
  });

  final String phoneNumber;
  final VoidCallback onChange;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(
          phoneNumber,
          style: AppTextStyles.bodyMedium(
            color: AppColors.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(width: AppDimensions.space6),
        GestureDetector(
          onTap: onChange,
          child: Text(
            'Change',
            style: AppTextStyles.bodyMedium(
              color: AppColors.primary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
