import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/pages/widgets/history_period_selector.dart';
import 'package:material_ui/material_ui.dart';

/// Title row for Trip history: "Trip history" + period selector.
class HistoryScreenHeader extends StatelessWidget {
  const HistoryScreenHeader({
    super.key,
    this.periodLabel = HistoryStrings.periodThisMonth,
    this.onPeriodTap,
    this.periodExpanded = false,
  });

  final String periodLabel;
  final VoidCallback? onPeriodTap;
  final bool periodExpanded;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.screenPaddingH,
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              HistoryStrings.title,
              style: AppTextStyles.titleLarge(
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          HistoryPeriodSelector(
            label: periodLabel,
            onTap: onPeriodTap,
            expanded: periodExpanded,
          ),
        ],
      ),
    );
  }
}
