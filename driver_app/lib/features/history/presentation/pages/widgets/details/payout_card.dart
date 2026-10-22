import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter/material.dart';

class PayoutCard extends StatelessWidget {
  const PayoutCard({
    super.key,
    required this.data,
  });

  final PayoutCardViewData data;

  @override
  Widget build(BuildContext context) {
    if (data.kind == PayoutCardKind.none) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(AppDimensions.space16),
        decoration: BoxDecoration(
          color: data.fill,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.info_outline,
              size: 16,
              color: AppColors.textSecondary,
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                data.noneReason == null
                    ? (data.body ?? HistoryStrings.payoutNoneBody)
                    : '${data.body ?? HistoryStrings.payoutNoneBody} ${data.noneReason}',
                style: AppTextStyles.bodySmall(
                  color: AppColors.textSecondary,
                  height: 18 / 13,
                ),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: data.fill,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: data.showBorder
            ? Border.all(color: AppColors.borderDefault)
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  HistoryStrings.payoutTitle,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Container(
                height: 24,
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space10,
                ),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: data.badgeFill,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  data.badgeLabel,
                  style: AppTextStyles.statusBadge(
                    color: data.badgeTextColor,
                  ).copyWith(fontSize: 12, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          if (data.kind == PayoutCardKind.credited) ...[
            const SizedBox(height: AppDimensions.space12),
            Row(
              children: [
                Expanded(
                  child: Text(
                    HistoryStrings.payoutYourLabel,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                Text(
                  data.payoutAmountLabel ?? '',
                  style: AppTextStyles.titleMedium(
                    color: AppColors.successDark,
                    fontWeight: FontWeight.w700,
                  ).copyWith(fontSize: 20),
                ),
              ],
            ),
            if (data.caption != null) ...[
              const SizedBox(height: AppDimensions.space8),
              Text(
                data.caption!,
                style: AppTextStyles.caption(
                  color: AppColors.textSecondary,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ],
          if (data.kind == PayoutCardKind.decidedByAdmin) ...[
            const SizedBox(height: AppDimensions.space12),
            Text(
              data.body ?? HistoryStrings.payoutDecidedBody,
              style: AppTextStyles.bodySmall(
                color: AppColors.textSecondary,
                height: 18 / 13,
              ),
            ),
            if (data.payoutAmountLabel != null) ...[
              const SizedBox(height: AppDimensions.space12),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      HistoryStrings.payoutYourLabel,
                      style: AppTextStyles.bodyLarge(
                        color: AppColors.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Text(
                    data.payoutAmountLabel!,
                    style: AppTextStyles.titleMedium(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ],
          ],
        ],
      ),
    );
  }
}
