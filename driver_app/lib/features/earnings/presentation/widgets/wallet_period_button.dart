import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_period.dart';
import 'package:driver_app/features/earnings/presentation/controllers/wallet_controller.dart';
import 'package:material_ui/material_ui.dart';

/// Period filter for the wallet transactions list.
class WalletPeriodButton extends StatelessWidget {
  const WalletPeriodButton({
    super.key,
    required this.label,
    required this.enabled,
    required this.onSelected,
  });

  final String label;
  final bool enabled;
  final ValueChanged<WalletPeriod> onSelected;

  @override
  Widget build(BuildContext context) {
    final pill = _PeriodPill(label: label, enabled: enabled);

    if (!enabled) return pill;

    return PopupMenuButton<WalletPeriod>(
      tooltip: label,
      onSelected: onSelected,
      itemBuilder: (context) => [
        for (final value in WalletPeriod.values)
          PopupMenuItem<WalletPeriod>(
            value: value,
            height: 48,
            child: Text(WalletController.labelFor(value)),
          ),
      ],
      child: pill,
    );
  }
}

class _PeriodPill extends StatelessWidget {
  const _PeriodPill({required this.label, required this.enabled});

  final String label;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final color = enabled ? AppColors.textPrimary : AppColors.textDisabled;

    return ConstrainedBox(
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.surfaceCard,
          borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.chipLabel(color: color),
                ),
              ),
              const SizedBox(width: AppDimensions.space4),
              Icon(
                Icons.keyboard_arrow_down_rounded,
                size: AppDimensions.iconMd,
                color: enabled
                    ? AppColors.textSecondary
                    : AppColors.textDisabled,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
