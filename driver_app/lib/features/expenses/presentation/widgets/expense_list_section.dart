import 'dart:io';

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/expenses/presentation/content/expenses_strings.dart';
import 'package:driver_app/features/expenses/presentation/models/logged_expense.dart';
import 'package:material_ui/material_ui.dart';

class ExpenseListSection extends StatelessWidget {
  const ExpenseListSection({
    super.key,
    required this.expenses,
    required this.total,
    required this.onDelete,
    this.enabled = true,
  });

  final List<LoggedExpense> expenses;
  final double total;
  final ValueChanged<String> onDelete;

  /// When false, rows stay visible but look inactive (e.g. "no expenses").
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: enabled ? 1 : 0.45,
      child: Column(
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
                  horizontal: AppDimensions.space10,
                  vertical: AppDimensions.space4,
                ),
                decoration: BoxDecoration(
                  color: AppColors.surfaceAlt,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                ),
                child: Text(
                  'Total ₹${total.toStringAsFixed(0)}',
                  style: AppTextStyles.dataMono(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space8),
          if (expenses.isEmpty)
            AppSurfaceCard(
              elevated: false,
              padding: const EdgeInsets.all(AppDimensions.space24),
              child: Column(
                children: [
                  const Icon(
                    Icons.receipt_long_outlined,
                    size: AppDimensions.iconLg,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(height: AppDimensions.space8),
                  Text(
                    ExpensesStrings.emptyTitle,
                    style: AppTextStyles.titleSmall(),
                  ),
                  const SizedBox(height: AppDimensions.space4),
                  Text(
                    ExpensesStrings.emptySubtitle,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textSecondary,
                    ),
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
                  enabled: enabled,
                  onDelete: () => onDelete(expense.id),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _ExpenseRow extends StatelessWidget {
  const _ExpenseRow({
    required this.expense,
    required this.enabled,
    required this.onDelete,
  });

  final LoggedExpense expense;
  final bool enabled;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final receiptPath = expense.receiptPath;

    return AppSurfaceCard(
      elevated: false,
      padding: const EdgeInsets.all(AppDimensions.space12),
      color: enabled ? AppColors.surface : AppColors.buttonDisabledFill,
      child: Row(
        children: [
          _TypeOrReceiptThumb(
            type: expense.type,
            receiptPath: receiptPath,
            enabled: enabled,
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
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textSecondary,
                    ),
                  )
                else if (receiptPath != null)
                  Text(
                    'Receipt attached',
                    style: AppTextStyles.bodyMedium(
                      color: AppColors.textSecondary,
                    ),
                  ),
              ],
            ),
          ),
          Text(
            '₹${expense.amount.toStringAsFixed(0)}',
            style: AppTextStyles.dataMono(
              fontWeight: FontWeight.w700,
            ),
          ),
          IconButton(
            onPressed: enabled ? onDelete : null,
            icon: const Icon(Icons.delete_outline_rounded),
            color: enabled ? AppColors.errorText : AppColors.textMuted,
          ),
        ],
      ),
    );
  }
}

class _TypeOrReceiptThumb extends StatelessWidget {
  const _TypeOrReceiptThumb({
    required this.type,
    required this.receiptPath,
    required this.enabled,
  });

  final String type;
  final String? receiptPath;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final path = receiptPath;
    if (path != null && path.isNotEmpty) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Image.file(
          File(path),
          width: 40,
          height: 40,
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) => _TypeIcon(type: type, enabled: enabled),
        ),
      );
    }
    return _TypeIcon(type: type, enabled: enabled);
  }
}

class _TypeIcon extends StatelessWidget {
  const _TypeIcon({required this.type, required this.enabled});

  final String type;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        color: AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Icon(
        _iconFor(type),
        color: enabled ? AppColors.textSecondary : AppColors.textMuted,
        size: AppDimensions.iconSm,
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
