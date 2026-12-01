import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/earnings/presentation/content/earnings_strings.dart';
import 'package:driver_app/features/earnings/presentation/earnings_dummy_data.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// One recent trip credit, salary accrual, payout, or held trip line.
class WalletTransactionTile extends StatelessWidget {
  const WalletTransactionTile({super.key, required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final borderColor = transaction.isHeld
        ? AppColors.warningBorder
        : transaction.isNotCredited
            ? AppColors.errorBorder
            : AppColors.borderDefault;

    return AppSurfaceCard(
      borderColor: borderColor,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _LedgerIcon(transaction: transaction),
          const SizedBox(width: AppDimensions.space12),
          Expanded(child: _LedgerDetails(transaction: transaction)),
          const SizedBox(width: AppDimensions.space12),
          _AmountColumn(transaction: transaction),
        ],
      ),
    );
  }
}

class _LedgerIcon extends StatelessWidget {
  const _LedgerIcon({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final (Color bg, Color fg, IconData icon) = () {
      if (transaction.isSalaryLine) {
        return (
          AppColors.infoLight,
          AppColors.infoText,
          Icons.payments_outlined,
        );
      }
      if (transaction.isHeld) {
        return (
          AppColors.warningLight,
          AppColors.warningText,
          Icons.hourglass_top_rounded,
        );
      }
      if (transaction.isNotCredited) {
        return (
          AppColors.errorLight,
          AppColors.errorText,
          Icons.cancel_outlined,
        );
      }
      if (transaction.isDebit) {
        return (
          AppColors.surfaceAlt,
          AppColors.textSecondary,
          Icons.south_west_rounded,
        );
      }
      return (
        AppColors.successLight,
        AppColors.successText,
        Icons.north_east_rounded,
      );
    }();

    return SizedBox(
      width: 36,
      height: 36,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
        ),
        child: Icon(icon, color: fg, size: AppDimensions.iconSm),
      ),
    );
  }
}

class _LedgerDetails extends StatelessWidget {
  const _LedgerDetails({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    final detail = transaction.detailLabel;
    final statusBadge = _statusBadge(transaction);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Flexible(
              child: Text(
                transaction.tripLabel,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            if (statusBadge != null) ...[
              const SizedBox(width: AppDimensions.space8),
              statusBadge,
            ],
          ],
        ),
        if (transaction.routeLabel.trim().isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            transaction.routeLabel,
            maxLines: transaction.isSalaryLine ? 2 : 1,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ],
        if (detail != null) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            detail,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTextStyles.dataMono(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
        const SizedBox(height: AppDimensions.space4),
        Text(
          transaction.whenLabel,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTextStyles.caption(color: AppColors.textMuted),
        ),
      ],
    );
  }

  /// Skill: status badge only for On hold / Not credited.
  Widget? _statusBadge(WalletTransactionPreview transaction) {
    if (transaction.isHeld) {
      return const AppStatusBadge(
        label: EarningsStrings.onHoldBadge,
        tone: AppStatusTone.warning,
        icon: Icons.hourglass_top_rounded,
      );
    }
    if (transaction.isNotCredited) {
      return const AppStatusBadge(
        label: EarningsStrings.notCreditedBadge,
        tone: AppStatusTone.error,
        icon: Icons.cancel_outlined,
      );
    }
    return null;
  }
}

class _AmountColumn extends StatelessWidget {
  const _AmountColumn({required this.transaction});

  final WalletTransactionPreview transaction;

  @override
  Widget build(BuildContext context) {
    if (transaction.isNotCredited) {
      return Text(
        transaction.amountLabel,
        style: AppTextStyles.dataMono(
          color: AppColors.textMuted,
          fontWeight: FontWeight.w700,
        ).copyWith(decoration: TextDecoration.lineThrough),
      );
    }

    final Color amountColor;
    if (transaction.isHeld) {
      amountColor = AppColors.textSecondary;
    } else if (transaction.isDebit) {
      amountColor = AppColors.textPrimary;
    } else {
      amountColor = AppColors.successText;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(
          transaction.amountLabel,
          style: AppTextStyles.dataMono(
            color: amountColor,
            fontWeight: FontWeight.w700,
          ),
        ),
        // Skill: no running balance. Salary lines still note they are payroll-only.
        if (!transaction.showBalanceAfter) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            EarningsStrings.notInWalletBalance,
            style: AppTextStyles.caption(color: AppColors.textMuted),
          ),
        ],
      ],
    );
  }
}
