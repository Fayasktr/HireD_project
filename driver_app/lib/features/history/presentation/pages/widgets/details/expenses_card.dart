import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/receipt_viewer.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/material.dart';

class ExpensesCard extends StatelessWidget {
  const ExpensesCard({
    super.key,
    required this.data,
  });

  final ExpensesCardViewData data;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  HistoryStrings.expensesTitle,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Text(
                data.totalLabel,
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          if (data.isEmpty) ...[
            const SizedBox(height: AppDimensions.space12),
            Text(
              HistoryStrings.expensesEmpty,
              style: AppTextStyles.bodySmall(
                color: AppColors.textMuted,
                fontWeight: FontWeight.w500,
              ),
            ),
          ] else ...[
            const SizedBox(height: AppDimensions.space8),
            for (var i = 0; i < data.rows.length; i++) ...[
              if (i > 0)
                const Divider(height: 1, thickness: 1, color: AppColors.divider),
              _ExpenseRow(row: data.rows[i]),
            ],
          ],
          const SizedBox(height: AppDimensions.space12),
          Text(
            HistoryStrings.expensesFooter,
            style: AppTextStyles.caption(
              color: AppColors.textMuted,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}

class _ExpenseRow extends StatelessWidget {
  const _ExpenseRow({required this.row});

  final ExpenseRowViewData row;

  @override
  Widget build(BuildContext context) {
    final hasReceipt =
        row.receiptUrl != null && row.receiptUrl!.trim().isNotEmpty;

    return SizedBox(
      height: 44,
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(row.icon, size: 18, color: AppColors.primary),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  row.name,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w500,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
                if (row.description != null &&
                    row.description!.trim().isNotEmpty)
                  Text(
                    row.description!,
                    style: AppTextStyles.caption(
                      color: AppColors.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
              ],
            ),
          ),
          if (hasReceipt)
            IconButton(
              onPressed: () => ReceiptViewer.show(context, row.receiptUrl!),
              icon: const Icon(
                Icons.receipt_long,
                size: 20,
                color: AppColors.primary,
              ),
              constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
              padding: EdgeInsets.zero,
              visualDensity: VisualDensity.compact,
            ),
          Text(
            row.amountLabel,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
