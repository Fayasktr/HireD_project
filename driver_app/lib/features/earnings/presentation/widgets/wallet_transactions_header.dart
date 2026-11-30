import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:material_ui/material_ui.dart';

/// "Transactions" title and recent-count chip (filters live on All transactions).
class WalletTransactionsHeader extends StatelessWidget {
  const WalletTransactionsHeader({
    super.key,
    required this.recentCount,
  });

  final int recentCount;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Flexible(
          child: Text(
            EarningsStrings.transactions,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.titleLarge(color: AppColors.textPrimary),
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        _RecentChip(label: EarningsStrings.recentCount(recentCount)),
      ],
    );
  }
}

class _RecentChip extends StatelessWidget {
  const _RecentChip({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.chipBackground,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space10,
          vertical: AppDimensions.space4,
        ),
        child: Text(
          label,
          style: AppTextStyles.caption(color: AppColors.chipText),
        ),
      ),
    );
  }
}
