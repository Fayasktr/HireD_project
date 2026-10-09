import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Selectable card for one [VehicleType] in the 3×2 grid.
class VehicleTypeTile extends StatelessWidget {
  const VehicleTypeTile({
    super.key,
    required this.type,
    required this.isSelected,
    required this.onTap,
  });

  final VehicleType type;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final accent = isSelected ? AppColors.primary : AppColors.textSecondary;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        child: Ink(
          height: AppDimensions.vehicleTypeTileHeight,
          decoration: BoxDecoration(
            color: isSelected ? AppColors.brandLight : AppColors.surfaceCard,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(
              color: isSelected ? AppColors.primary : AppColors.borderDefault,
              width: isSelected ? 1.5 : 1,
            ),
            boxShadow: isSelected
                ? [
                    BoxShadow(
                      color: AppColors.textPrimary.withValues(alpha: 0.05),
                      offset: const Offset(0, 1),
                      blurRadius: 1,
                    ),
                  ]
                : null,
          ),
          child: Stack(
            children: [
              Center(
                child: Padding(
                  padding: const EdgeInsets.all(AppDimensions.space8),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      SvgPicture.asset(
                        type.iconAsset,
                        colorFilter: ColorFilter.mode(accent, BlendMode.srcIn),
                      ),
                      const SizedBox(height: AppDimensions.space6),
                      Text(
                        type.label,
                        textAlign: TextAlign.center,
                        style: AppTextStyles.bodySmall(
                          color: accent,
                          fontWeight: FontWeight.w600,
                        ).copyWith(height: 16.25 / 13),
                      ),
                    ],
                  ),
                ),
              ),
              Positioned(
                top: AppDimensions.space8,
                right: AppDimensions.space8,
                child: SizedBox.square(
                  dimension: AppDimensions.vehicleTypeIconBadge,
                  child: SvgPicture.asset(
                    AppAssets.info,
                    fit: BoxFit.contain,
                    colorFilter: ColorFilter.mode(accent, BlendMode.srcIn),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
