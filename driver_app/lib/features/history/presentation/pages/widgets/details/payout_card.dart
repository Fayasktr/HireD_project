import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

class PayoutCard extends StatelessWidget {
  const PayoutCard({
    super.key,
    required this.data,
  });

  final PayoutCardViewData data;

  @override
  Widget build(BuildContext context) {
    if (data.kind == PayoutCardKind.none) {
      return AppSurfaceCard(
        color: data.fill,
        elevated: false,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(
              Icons.info_outline,
              size: AppDimensions.iconXs,
              color: AppColors.textSecondary,
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                data.noneReason == null
                    ? (data.body ?? HistoryStrings.payoutNoneBody)
                    : '${data.body ?? HistoryStrings.payoutNoneBody} ${data.noneReason}',
                style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
              ),
            ),
          ],
        ),
      );
    }

    return AppSurfaceCard(
      color: data.fill,
      borderColor: data.showBorder ? AppColors.borderDefault : data.fill,
      elevated: data.showBorder,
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
              AppStatusBadge(
                label: data.badgeLabel,
                tone: _badgeTone(data),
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
                  style: AppTextStyles.dataMono(
                    color: AppColors.successText,
                    fontWeight: FontWeight.w700,
                    fontSize: 20,
                  ),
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
              style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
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
                    style: AppTextStyles.dataMono(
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

  AppStatusTone _badgeTone(PayoutCardViewData data) {
    if (data.kind == PayoutCardKind.credited) return AppStatusTone.success;
    if (data.badgeTextColor == AppColors.warningText ||
        data.badgeTextColor == AppColors.warningDark) {
      return AppStatusTone.warning;
    }
    if (data.badgeTextColor == AppColors.errorText ||
        data.badgeTextColor == AppColors.errorDark) {
      return AppStatusTone.error;
    }
    return AppStatusTone.neutral;
  }
}
