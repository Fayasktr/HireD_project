import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_sheet_scaffold.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_support_button.dart';
import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';

/// Outcome shown after a concern submit attempt (success or failure).
enum ConcernOutcomeKind { success, failure }

/// Shared outcome sheet after submitting any concern type.
///
/// Sizes to content so actions stay compact — unlike form sheets that need
/// a tall scrollable body.
class ConcernSuccessSheet extends StatelessWidget {
  const ConcernSuccessSheet({
    super.key,
    this.supportPhone,
    this.kind = ConcernOutcomeKind.success,
    this.message,
  });

  final String? supportPhone;
  final ConcernOutcomeKind kind;

  /// Optional detail under the subtitle (typically the API failure message).
  final String? message;

  static Future<void> show(BuildContext context, {String? supportPhone}) {
    return _show(
      context,
      kind: ConcernOutcomeKind.success,
      supportPhone: supportPhone,
    );
  }

  static Future<void> showFailure(
    BuildContext context, {
    String? message,
    String? supportPhone,
  }) {
    return _show(
      context,
      kind: ConcernOutcomeKind.failure,
      message: message,
      supportPhone: supportPhone,
    );
  }

  static Future<void> _show(
    BuildContext context, {
    required ConcernOutcomeKind kind,
    String? message,
    String? supportPhone,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => ConcernSuccessSheet(
        kind: kind,
        message: message,
        supportPhone: supportPhone ?? ConcernStrings.supportPhone,
      ),
    );
  }

  bool get _isSuccess => kind == ConcernOutcomeKind.success;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final title = _isSuccess
        ? ConcernStrings.successTitle
        : ConcernStrings.failureTitle;
    final subtitle = _isSuccess
        ? ConcernStrings.successSubtitle
        : (message?.trim().isNotEmpty == true
            ? message!.trim()
            : ConcernStrings.failureSubtitle);
    final lottieAsset = _isSuccess
        ? AppAssets.concernSuccessLottie
        : AppAssets.concernErrorLottie;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: AppDimensions.space12),
            const ConcernSheetGrabber(),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space12,
                AppDimensions.screenPaddingH,
                0,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: AppTextStyles.titleMedium(
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(
                      Icons.close_rounded,
                      color: AppColors.textSecondary,
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space8,
                AppDimensions.screenPaddingH,
                AppDimensions.space16,
              ),
              child: Column(
                children: [
                  SizedBox(
                    width: 120,
                    height: 120,
                    child: Lottie.asset(
                      lottieAsset,
                      repeat: false,
                      fit: BoxFit.contain,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space16),
                  Text(
                    subtitle,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: AppDimensions.space20),
                  ConcernSupportButton(
                    phone: supportPhone ?? ConcernStrings.supportPhone,
                  ),
                  const SizedBox(height: AppDimensions.space12),
                  SizedBox(
                    width: double.infinity,
                    height: AppDimensions.inputHeight,
                    child: FilledButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text(ConcernStrings.done),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
