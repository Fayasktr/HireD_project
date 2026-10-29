import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/motion/app_motion.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:flutter/material.dart';

/// Softly dims [child] and blocks taps while the driver's duty status is
/// Offline, with an explanatory card on top. The header stays sharp.
///
/// This is the *duty* status (the Online switch), not network connectivity.
class TripsOfflineDimmedContent extends StatelessWidget {
  const TripsOfflineDimmedContent({
    super.key,
    required this.isOffline,
    required this.child,
  });

  final bool isOffline;
  final Widget child;

  static const List<double> _grayscale = <double>[
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0.2126, 0.7152, 0.0722, 0, 0,
    0, 0, 0, 1, 0,
  ];

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        AbsorbPointer(
          absorbing: isOffline,
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeInOut,
            opacity: isOffline ? 0.45 : 1,
            child: ColorFiltered(
              colorFilter: isOffline
                  ? const ColorFilter.matrix(_grayscale)
                  : const ColorFilter.mode(Colors.transparent, BlendMode.dst),
              child: child,
            ),
          ),
        ),
        IgnorePointer(
          ignoring: !isOffline,
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeInOut,
            opacity: isOffline ? 1 : 0,
            child: AnimatedScale(
              duration: AppMotion.base,
              curve: AppMotion.enter,
              scale: isOffline ? 1 : 0.96,
              child: const _OfflineStatusCard(),
            ),
          ),
        ),
      ],
    );
  }
}

class _OfflineStatusCard extends StatelessWidget {
  const _OfflineStatusCard();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.screenPaddingH,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(color: AppColors.borderBrand),
            boxShadow: [
              BoxShadow(
                color: AppColors.primary.withValues(alpha: 0.12),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.space20,
              AppDimensions.space24,
              AppDimensions.space20,
              AppDimensions.space24,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 52,
                  height: 52,
                  decoration: const BoxDecoration(
                    color: AppColors.brandLight,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.power_settings_new_rounded,
                    color: AppColors.primary,
                    size: 26,
                  ),
                ),
                const SizedBox(height: AppDimensions.space12),
                Text(
                  TripsStrings.offlineOverlayTitle,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.titleMedium(
                    color: AppColors.primaryDark,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppDimensions.space8),
                Text(
                  TripsStrings.offlineOverlayBody,
                  textAlign: TextAlign.center,
                  style: AppTextStyles.bodyMedium(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: AppDimensions.space16),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: AppColors.brandLight,
                    borderRadius:
                        BorderRadius.circular(AppDimensions.radiusMd),
                    border: Border.all(color: AppColors.borderBrand),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(AppDimensions.space12),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.toggle_on_rounded,
                          color: AppColors.primary,
                          size: 28,
                        ),
                        const SizedBox(width: AppDimensions.space8),
                        Expanded(
                          child: Text(
                            TripsStrings.offlineOverlayHint,
                            style: AppTextStyles.bodySmall(
                              color: AppColors.textPrimary,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
