import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/features/earnings/presentation/widgets/wallet_loaded_view.dart';
import 'package:flutter/material.dart';

/// Disabled state: figures stay visible, the period filter does not respond.
class WalletDisabledView extends StatelessWidget {
  const WalletDisabledView({
    super.key,
    required this.summary,
    required this.period,
    required this.onPeriodSelected,
  });

  final WalletSummaryPreview summary;
  final WalletPeriod period;
  final ValueChanged<WalletPeriod> onPeriodSelected;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        const _DisabledBanner(),
        Expanded(
          child: WalletLoadedView(
            summary: summary,
            period: period,
            periodEarningsLabel: WalletController.earningsLabelFor(period),
            onPeriodSelected: onPeriodSelected,
            interactionsEnabled: false,
          ),
        ),
      ],
    );
  }
}

class _DisabledBanner extends StatelessWidget {
  const _DisabledBanner();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        0,
        AppDimensions.screenPaddingH,
        AppDimensions.space12,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.warningLight,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          border: Border.all(color: AppColors.warningBorder),
        ),
        child: Padding(
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                EarningsStrings.disabledTitle,
                style: AppTextStyles.titleSmall(color: AppColors.warningText),
              ),
              const SizedBox(height: AppDimensions.space4),
              Text(
                EarningsStrings.disabledBody,
                style: AppTextStyles.bodySmall(color: AppColors.warningText),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
