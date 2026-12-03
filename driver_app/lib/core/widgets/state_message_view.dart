import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:material_ui/material_ui.dart';

/// Colour family of a [StateMessageView] icon medallion.
enum StateTone { brand, neutral, warning, error, info }

/// One layout for every "nothing to show" screen state: empty, offline,
/// error, not found, unauthorized.
///
/// Presentational only — callers decide the copy and the action. Animates in
/// (icon pop, then text) unless the platform asks to reduce motion.
class StateMessageView extends StatelessWidget {
  const StateMessageView({
    super.key,
    required this.icon,
    required this.title,
    this.body,
    this.tone = StateTone.brand,
    this.actionLabel,
    this.onAction,
    this.actionIcon,
    this.secondaryLabel,
    this.onSecondary,
    this.illustration,
  });

  final IconData icon;
  final String title;
  final String? body;
  final StateTone tone;
  final String? actionLabel;
  final VoidCallback? onAction;
  final IconData? actionIcon;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;

  /// Replaces the default icon medallion when provided.
  final Widget? illustration;

  @override
  Widget build(BuildContext context) {
    final hasAction = actionLabel != null && onAction != null;
    final hasSecondary = secondaryLabel != null && onSecondary != null;

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space32,
          vertical: AppDimensions.space24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            _PopIn(
              child: illustration ?? _Medallion(icon: icon, tone: tone),
            ),
            const SizedBox(height: AppDimensions.space20),
            FadeSlideIn(
              index: 1,
              dy: 10,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: AppTextStyles.titleMedium(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (body != null && body!.isNotEmpty) ...[
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      body!,
                      textAlign: TextAlign.center,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (hasAction || hasSecondary) ...[
              const SizedBox(height: AppDimensions.space24),
              FadeSlideIn(
                index: 2,
                dy: 10,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (hasAction)
                      PressScale(
                        pressedScale: 0.96,
                        child: FilledButton.icon(
                          onPressed: () {
                            AppMotion.confirm();
                            onAction!();
                          },
                          icon: Icon(actionIcon ?? Icons.refresh_rounded),
                          label: Text(actionLabel!),
                        ),
                      ),
                    if (hasSecondary)
                      TextButton(
                        onPressed: () {
                          AppMotion.tap();
                          onSecondary!();
                        },
                        child: Text(secondaryLabel!),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Medallion extends StatelessWidget {
  const _Medallion({required this.icon, required this.tone});

  final IconData icon;
  final StateTone tone;

  @override
  Widget build(BuildContext context) {
    final (soft, strong) = switch (tone) {
      StateTone.brand => (AppColors.brandLight, AppColors.primary),
      StateTone.neutral => (AppColors.surfaceContainerLow, AppColors.textSecondary),
      StateTone.warning => (AppColors.warningLight, AppColors.warningDark),
      StateTone.error => (AppColors.errorLight, AppColors.errorDark),
      StateTone.info => (AppColors.infoLight, AppColors.infoDark),
    };

    return Container(
      width: 104,
      height: 104,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: soft.withValues(alpha: 0.55),
      ),
      alignment: Alignment.center,
      child: Container(
        width: 72,
        height: 72,
        decoration: BoxDecoration(shape: BoxShape.circle, color: soft),
        child: Icon(icon, size: 34, color: strong),
      ),
    );
  }
}

class _PopIn extends StatelessWidget {
  const _PopIn({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.disableAnimationsOf(context);
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: reduce ? 1 : 0.6, end: 1),
      duration: reduce ? Duration.zero : AppMotion.slow,
      curve: AppMotion.emphasized,
      builder: (context, v, child) => Opacity(
        opacity: v.clamp(0.0, 1.0),
        child: Transform.scale(scale: v, child: child),
      ),
      child: child,
    );
  }
}
