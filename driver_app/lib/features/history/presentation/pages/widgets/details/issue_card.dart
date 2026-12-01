import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/details/issue_timeline.dart';
import 'package:driver_app/features/history/presentation/view_models/issue_card_data.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Issue card — takes only [IssueCardData] (no domain imports).
class IssueCard extends StatelessWidget {
  const IssueCard({
    super.key,
    required this.data,
  });

  final IssueCardData data;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      borderColor:
          data.isEmergency ? AppColors.errorOutline : AppColors.borderDefault,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: data.tileFill,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                ),
                child: Icon(data.icon, size: 20, color: data.iconColor),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Text(
                  data.typeLabel,
                  style: AppTextStyles.bodyLarge(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              AppStatusBadge(
                label: data.statusLabel,
                tone: _toneFor(data.statusTextColor),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          Text(
            HistoryStrings.reasonOverline,
            style: AppTextStyles.overline(color: AppColors.textMuted),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            data.reason,
            style: AppTextStyles.bodyMedium(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          _MessageBlock(
            overline: HistoryStrings.yourMessageOverline,
            overlineColor: AppColors.textMuted,
            text: data.message,
            fill: AppColors.slateFill,
          ),
          if (data.showResponse) ...[
            const SizedBox(height: AppDimensions.space8),
            _MessageBlock(
              overline: HistoryStrings.hiredResponseOverline,
              overlineColor: data.responseOverlineColor,
              text: data.responseText,
              fill: data.responseFill,
            ),
          ],
          const SizedBox(height: AppDimensions.space16),
          IssueTimeline(steps: data.timeline),
          const SizedBox(height: AppDimensions.space16),
          Row(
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
                  data.nextStepNote,
                  style: AppTextStyles.bodySmall(
                    color: AppColors.textSecondary,
                    height: 18 / 13,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

AppStatusTone _toneFor(Color textColor) {
  if (textColor == AppColors.successText ||
      textColor == AppColors.successDark ||
      textColor == AppColors.success) {
    return AppStatusTone.success;
  }
  if (textColor == AppColors.warningText ||
      textColor == AppColors.warningDark ||
      textColor == AppColors.warning) {
    return AppStatusTone.warning;
  }
  if (textColor == AppColors.errorText ||
      textColor == AppColors.errorDark ||
      textColor == AppColors.error) {
    return AppStatusTone.error;
  }
  if (textColor == AppColors.infoText ||
      textColor == AppColors.infoDark ||
      textColor == AppColors.info) {
    return AppStatusTone.info;
  }
  return AppStatusTone.neutral;
}

class _MessageBlock extends StatelessWidget {
  const _MessageBlock({
    required this.overline,
    required this.overlineColor,
    required this.text,
    required this.fill,
  });

  final String overline;
  final Color overlineColor;
  final String text;
  final Color fill;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.space12),
      decoration: BoxDecoration(
        color: fill,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            overline,
            style: AppTextStyles.overline(color: overlineColor),
          ),
          const SizedBox(height: AppDimensions.space4),
          Text(
            text,
            style: AppTextStyles.bodySmall(
              color: AppColors.textPrimary,
              height: 18 / 13,
            ),
          ),
        ],
      ),
    );
  }
}
