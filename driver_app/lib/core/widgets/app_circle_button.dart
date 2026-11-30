import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:material_ui/material_ui.dart';

/// Round icon button with press-scale + haptic feedback.
///
/// [filled] uses the brand colour (primary actions such as Call); otherwise a
/// white button with a hairline border (map-overlay / app bar actions).
class AppCircleButton extends StatelessWidget {
  const AppCircleButton({
    super.key,
    required this.icon,
    required this.onPressed,
    required this.tooltip,
    this.filled = false,
    this.size = 44,
  });

  final IconData icon;
  final VoidCallback onPressed;
  final String tooltip;
  final bool filled;
  final double size;

  @override
  Widget build(BuildContext context) {
    final bg = filled ? AppColors.primary : AppColors.surfaceCard;
    final fg = filled ? AppColors.onPrimary : AppColors.textPrimary;

    return Tooltip(
      message: tooltip,
      child: PressScale(
        pressedScale: 0.92,
        child: DecoratedBox(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: AppColors.textPrimary.withValues(alpha: 0.12),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Material(
            color: bg,
            shape: CircleBorder(
              side: filled
                  ? BorderSide.none
                  : const BorderSide(color: AppColors.borderSubtle),
            ),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () {
                AppMotion.tap();
                onPressed();
              },
              child: SizedBox(
                width: size,
                height: size,
                child: Icon(icon, size: 22, color: fg),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
