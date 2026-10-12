import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/trips/presentation/models/trip_ui_models.dart';
import 'package:flutter/material.dart';

class ExpenseListSection extends StatelessWidget {
  const ExpenseListSection({
    super.key,
    required this.expenses,
    required this.total,
    required this.onDelete,
  });

  final List<TripExpenseUi> expenses;
  final double total;
  final ValueChanged<String> onDelete;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                ExpensesStrings.addedExpenses,
                style: AppTextStyles.titleSmall(),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space8,
                vertical: AppDimensions.space4,
              ),
              decoration: BoxDecoration(
                color: AppColors.brandLight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              ),
              child: Text(
                'Total ₹${total.toStringAsFixed(0)}',
                style: AppTextStyles.caption(
                  color: AppColors.primary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.space8),
        if (expenses.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppDimensions.space24),
            decoration: BoxDecoration(
              color: AppColors.surfaceCard,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(color: AppColors.borderSubtle),
            ),
            child: Column(
              children: [
                const Icon(
                  Icons.receipt_long_outlined,
                  size: 36,
                  color: AppColors.textMuted,
                ),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  ExpensesStrings.emptyTitle,
                  style: AppTextStyles.bodyMedium(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: AppDimensions.space4),
                Text(
                  ExpensesStrings.emptySubtitle,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodySmall(color: AppColors.textMuted),
                ),
              ],
            ),
          )
        else
          ...expenses.map(
            (expense) => Padding(
              padding: const EdgeInsets.only(bottom: AppDimensions.space8),
              child: _ExpenseRow(
                expense: expense,
                onDelete: () => onDelete(expense.id),
              ),
            ),
          ),
      ],
    );
  }
}

class _ExpenseRow extends StatelessWidget {
  const _ExpenseRow({required this.expense, required this.onDelete});

  final TripExpenseUi expense;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: AppColors.surfaceCard,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        border: Border.all(color: AppColors.borderSubtle),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: AppColors.brandLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(
              _iconFor(expense.type),
              color: AppColors.primary,
              size: 20,
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  expense.type,
                  style: AppTextStyles.bodyMedium(fontWeight: FontWeight.w600),
                ),
                if (expense.note != null)
                  Text(
                    expense.note!,
                    style: AppTextStyles.bodySmall(
                      color: AppColors.textSecondary,
                    ),
                  ),
              ],
            ),
          ),
          Text(
            '₹${expense.amount.toStringAsFixed(0)}',
            style: AppTextStyles.bodyMedium(fontWeight: FontWeight.w700),
          ),
          IconButton(
            onPressed: onDelete,
            icon: const Icon(Icons.delete_outline_rounded),
            color: AppColors.error,
          ),
        ],
      ),
    );
  }

  IconData _iconFor(String type) {
    switch (type) {
      case ExpensesStrings.fuel:
        return Icons.local_gas_station_outlined;
      case ExpensesStrings.toll:
        return Icons.toll_outlined;
      case ExpensesStrings.parking:
        return Icons.local_parking_rounded;
      default:
        return Icons.more_horiz_rounded;
    }
  }
}
