import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/shared/utils/tel_uri.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

/// Opens the phone dialer with the configured HireD support number.
class ConcernSupportButton extends StatelessWidget {
  const ConcernSupportButton({super.key, this.phone, this.filled = false});

  final String? phone;
  final bool filled;

  Future<void> _dial(BuildContext context) async {
    final uri = telUri(phone ?? ConcernStrings.supportPhone);
    if (uri == null) {
      if (context.mounted) {
        AppSnackBar.error(context, ConcernStrings.dialFailed);
      }
      return;
    }
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && context.mounted) {
        AppSnackBar.error(context, ConcernStrings.dialFailed);
      }
    } catch (_) {
      if (context.mounted) {
        AppSnackBar.error(context, ConcernStrings.dialFailed);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (filled) {
      return SizedBox(
        width: double.infinity,
        child: FilledButton.icon(
          onPressed: () => _dial(context),
          icon: const Icon(Icons.phone_outlined, size: 20),
          label: const Text(ConcernStrings.contactSupport),
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            backgroundColor: AppColors.primary,
          ),
        ),
      );
    }

    return SizedBox(
      width: double.infinity,
      child: OutlinedButton.icon(
        onPressed: () => _dial(context),
        icon: const Icon(Icons.phone_outlined, size: 20),
        label: Text(
          ConcernStrings.contactSupport,
          style: AppTextStyles.buttonMedium(color: AppColors.primary),
        ),
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          foregroundColor: AppColors.primary,
          side: const BorderSide(color: AppColors.borderBrand),
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
          ),
        ),
      ),
    );
  }
}
