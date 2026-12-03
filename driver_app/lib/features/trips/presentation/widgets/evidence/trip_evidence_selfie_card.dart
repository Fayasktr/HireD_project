import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/widgets/common/trip_pill.dart';
import 'package:material_ui/material_ui.dart';

/// Tap-to-capture selfie row used in start/close evidence flows.
class TripEvidenceSelfieCard extends StatelessWidget {
  const TripEvidenceSelfieCard({
    super.key,
    required this.captured,
    required this.onTap,
    this.subtitle,
  });

  final bool captured;
  final VoidCallback onTap;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      onTap: onTap,
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: captured ? AppColors.successLight : AppColors.infoLight,
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(
              captured
                  ? Icons.check_circle_outline_rounded
                  : Icons.camera_front_outlined,
              color: captured ? AppColors.successText : AppColors.infoText,
            ),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  captured
                      ? TripsStrings.selfieUploaded
                      : TripsStrings.selfieConsentProceed,
                  style: AppTextStyles.bodyMedium(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: AppDimensions.space2),
                  Text(
                    subtitle!,
                    style: AppTextStyles.caption(color: AppColors.textMuted),
                  ),
                ],
              ],
            ),
          ),
          if (captured)
            const TripPill(
              label: 'Done',
              tone: TripPillTone.success,
              icon: Icons.verified_outlined,
            )
          else
            const Icon(
              Icons.chevron_right_rounded,
              color: AppColors.textMuted,
            ),
        ],
      ),
    );
  }
}