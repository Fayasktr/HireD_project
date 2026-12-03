import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Selectable card for one [VehicleType] in the vehicle-type row.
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
                  padding: const EdgeInsets.fromLTRB(
                    AppDimensions.space4,
                    AppDimensions.space12,
                    AppDimensions.space4,
                    AppDimensions.space6,
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SvgPicture.asset(
                        type.iconAsset,
                        width: AppDimensions.iconMd,
                        height: AppDimensions.iconMd,
                        colorFilter: ColorFilter.mode(accent, BlendMode.srcIn),
                      ),
                      const SizedBox(height: AppDimensions.space4),
                      Text(
                        type.label,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.caption(
                          color: accent,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Positioned(
                top: AppDimensions.space4,
                right: AppDimensions.space4,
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
