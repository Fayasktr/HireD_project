import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:material_ui/material_ui.dart';

/// Semantic colour of a [TripPill], mapped to the app status tokens.
enum TripPillTone { brand, success, warning, error, info, neutral }

/// Small rounded label — status badges, meta chips and payout tags all share
/// this one implementation.
class TripPill extends StatelessWidget {
  const TripPill({
    super.key,
    required this.label,
    this.tone = TripPillTone.brand,
    this.icon,
    this.showDot = false,
    this.caps = false,
  });

  final String label;
  final TripPillTone tone;
  final IconData? icon;

  /// Leading status dot (used by state badges such as ASSIGNED / CLOSED).
  final bool showDot;

  /// All-caps badge typography instead of caption typography.
  final bool caps;

  (Color bg, Color fg, Color accent) get _colors => switch (tone) {
    TripPillTone.brand => (
      AppColors.brandLight,
      AppColors.primaryDark,
      AppColors.primary,
    ),
    TripPillTone.success => (
      AppColors.successLight,
      AppColors.successText,
      AppColors.success,
    ),
    TripPillTone.warning => (
      AppColors.warningLight,
      AppColors.warningText,
      AppColors.warning,
    ),
    TripPillTone.error => (
      AppColors.errorLight,
      AppColors.errorText,
      AppColors.error,
    ),
    TripPillTone.info => (
      AppColors.infoLight,
      AppColors.infoText,
      AppColors.info,
    ),
    TripPillTone.neutral => (
      AppColors.chipBackground,
      AppColors.textSecondary,
      AppColors.textMuted,
    ),
  };

  @override
  Widget build(BuildContext context) {
    final (bg, fg, accent) = _colors;
    final style = caps
        ? AppTextStyles.statusBadge(color: fg)
        : AppTextStyles.caption(color: fg, fontWeight: FontWeight.w600);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space10,
        vertical: AppDimensions.space6,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showDot) ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: accent, shape: BoxShape.circle),
            ),
            const SizedBox(width: AppDimensions.space6),
          ] else if (icon != null) ...[
            Icon(icon, size: 14, color: accent),
            const SizedBox(width: AppDimensions.space4),
          ],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: style,
            ),
          ),
        ],
      ),
    );
  }
}
