import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/history_period_option.dart';
import 'package:material_ui/material_ui.dart';

/// Bottom sheet to pick the period shown in Trip history.
class HistoryPeriodSheet extends StatefulWidget {
  const HistoryPeriodSheet({
    super.key,
    required this.options,
    required this.initial,
  });

  final List<HistoryPeriodOption> options;
  final HistoryPeriodOption initial;

  /// Shows the sheet; resolves to the applied option, or `null` if dismissed.
  static Future<HistoryPeriodOption?> show(
    BuildContext context, {
    required List<HistoryPeriodOption> options,
    required HistoryPeriodOption initial,
  }) {
    return showModalBottomSheet<HistoryPeriodOption>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      barrierColor: AppColors.modalScrim,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => HistoryPeriodSheet(options: options, initial: initial),
    );
  }

  @override
  State<HistoryPeriodSheet> createState() => _HistoryPeriodSheetState();
}

class _HistoryPeriodSheetState extends State<HistoryPeriodSheet> {
  late HistoryPeriodOption _selected = widget.initial;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: AppDimensions.space12),
          Container(
            width: AppDimensions.sheetGrabberWidth,
            height: AppDimensions.sheetGrabberHeight,
            decoration: BoxDecoration(
              color: AppColors.dragHandle,
              borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space20,
              AppDimensions.screenPaddingH,
              AppDimensions.space8,
            ),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                HistoryStrings.periodSheetTitle,
                style: AppTextStyles.titleMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
          for (var i = 0; i < widget.options.length; i++) ...[
            if (i > 0)
              const Divider(
                height: 1,
                thickness: 1,
                color: AppColors.divider,
                indent: AppDimensions.screenPaddingH,
                endIndent: AppDimensions.screenPaddingH,
              ),
            _PeriodRadioRow(
              label: widget.options[i].label,
              selected: _selected.id == widget.options[i].id,
              onTap: () {
                AppMotion.tap();
                setState(() => _selected = widget.options[i]);
              },
            ),
          ],
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space16,
              AppDimensions.screenPaddingH,
              AppDimensions.space20,
            ),
            child: SizedBox(
              width: double.infinity,
              height: AppDimensions.inputHeight,
              child: PressScale(
                pressedScale: 0.98,
                child: FilledButton(
                  onPressed: () {
                    AppMotion.confirm();
                    Navigator.of(context).pop(_selected);
                  },
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: AppColors.onPrimary,
                    shape: RoundedRectangleBorder(
                      borderRadius:
                          BorderRadius.circular(AppDimensions.radiusLg),
                    ),
                  ),
                  child: Text(
                    HistoryStrings.periodApply,
                    style: AppTextStyles.buttonLarge(
                      color: AppColors.onPrimary,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PeriodRadioRow extends StatelessWidget {
  const _PeriodRadioRow({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      inMutuallyExclusiveGroup: true,
      checked: selected,
      button: true,
      label: label,
      excludeSemantics: true,
      child: AnimatedContainer(
        duration: AppMotion.base,
        curve: Curves.easeOutCubic,
        color: selected ? AppColors.brandLight : AppColors.surfaceCard,
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            onTap: onTap,
            child: SizedBox(
              height: 56,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.screenPaddingH,
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: AnimatedDefaultTextStyle(
                        duration: AppMotion.base,
                        style: AppTextStyles.buttonLarge(
                          color: selected
                              ? AppColors.primaryDark
                              : AppColors.textPrimary,
                          fontWeight:
                              selected ? FontWeight.w600 : FontWeight.w500,
                        ),
                        child: Text(label),
                      ),
                    ),
                    AnimatedSwitcher(
                      duration: AppMotion.fast,
                      switchInCurve: AppMotion.emphasized,
                      transitionBuilder: (child, animation) =>
                          ScaleTransition(scale: animation, child: child),
                      child: Icon(
                        selected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_off,
                        key: ValueKey(selected),
                        size: 20,
                        color:
                            selected ? AppColors.primary : AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
