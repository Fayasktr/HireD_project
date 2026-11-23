import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:flutter/material.dart';

/// Read-only payout classification pill (`SALARIED` | `COMMISSION` | `OUTSOURCED`).
class DriverTypeChip extends StatelessWidget {
  const DriverTypeChip({
    super.key,
    required this.driverType,
  });

  final DriverType driverType;

  @override
  Widget build(BuildContext context) {
    final label = switch (driverType) {
      DriverType.salaried => ProfileStrings.driverTypeSalaried,
      DriverType.commission => ProfileStrings.driverTypeCommission,
      DriverType.outsourced => ProfileStrings.driverTypeOutsourced,
    };

    return Semantics(
      label: '${ProfileStrings.driverTypeLabel}: $label',
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.infoLight,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space8,
            vertical: AppDimensions.space2,
          ),
          child: Text(
            label,
            style: AppTextStyles.caption(
              color: AppColors.infoText,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}
